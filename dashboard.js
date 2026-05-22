// =============================================
// OWNER EMAIL - الإيميل الخاص بصاحب المتجر
// =============================================
const OWNER_EMAIL = 'alymohamady509@gmail.com';

// Initialize EmailJS
(function() {
    try {
        // EmailJS Public Key - يمكن تعديله من إعدادات البريد في لوحة التحكم
        const savedKey = localStorage.getItem('emailjs_public_key');
        if (savedKey) {
            emailjs.init(savedKey);
        }
    } catch(e) {
        // EmailJS not loaded yet, will init on save
    }
})();

// ---- Send Invoice Email to Owner (alymohamady509@gmail.com) ----
function sendInvoiceEmailToOwner(invoiceData) {
    try {
        const pubKey   = localStorage.getItem('emailjs_public_key');
        const serId    = localStorage.getItem('emailjs_service_id');
        const tempId   = localStorage.getItem('emailjs_template_id');

        if (!pubKey || !serId || !tempId) {
            // EmailJS not configured yet – silently skip
            return;
        }

        emailjs.init(pubKey);

        const params = {
            to_email:       OWNER_EMAIL,
            invoice_number: invoiceData.invoiceNum  || 'N/A',
            customer_name:  invoiceData.customerName || 'عميل غير مسجل',
            customer_phone: invoiceData.customerPhone || '---',
            items_list:     invoiceData.itemsList     || '',
            subtotal:       invoiceData.subtotal      || 0,
            discount:       invoiceData.discount      || 0,
            total:          invoiceData.total         || 0,
            payment_method: invoiceData.paymentMethod || 'نقدي',
            order_type:     invoiceData.orderType     || 'معرض POS',
            order_date:     invoiceData.orderDate     || new Date().toLocaleString('ar-EG'),
            store_name:     'زين للعطور - المحمدي'
        };

        emailjs.send(serId, tempId, params)
            .then(() => {
                console.log('✅ تم إرسال الفاتورة بالإيميل إلى ' + OWNER_EMAIL);
            })
            .catch((err) => {
                console.warn('⚠️ فشل إرسال الإيميل:', err);
            });

    } catch(e) {
        console.warn('EmailJS error:', e);
    }
}

// ---- Fallback add-delivery-man modal in case full dashboard.js did not finish loading ----
if (!window.openAddDeliveryManModal) {
    window.openAddDeliveryManModal = () => {
        const name = prompt('أدخل الاسم الكامل للمندوب:')?.trim();
        if (!name) return alert('⚠️ الاسم مطلوب لإضافة المندوب.');

        const username = prompt('أدخل اسم المستخدم للمندوب (مثال: ahmed):')?.trim();
        if (!username) return alert('⚠️ اسم المستخدم مطلوب.');

        const password = prompt('أدخل كلمة مرور للمندوب:')?.trim();
        if (!password) return alert('⚠️ كلمة المرور مطلوبة.');

        const nationalId = prompt('أدخل الرقم القومي (14 رقم) للمندوب:')?.trim() || '';
        const motorcycle = prompt('أدخل رقم المكنة / لوحة الدراجة:')?.trim() || '';
        const license = prompt('أدخل رقم الرخصة / البطاقة:')?.trim() || '';

        const dMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        if (dMen.find(d => d.username === username)) {
            return alert('⚠️ اسم المستخدم هذا مستخدم بالفعل. اختر اسمًا آخر.');
        }
        if (['المدير', 'زين'].includes(username)) {
            return alert('⚠️ اسم المستخدم هذا محجوز للنظام. اختر اسمًا آخر.');
        }

        const newMan = {
            id: `DM-${Date.now()}`,
            name,
            username,
            password,
            nationalId,
            motorcycleNo: motorcycle,
            licenseNo: license,
            joinDate: new Date().toISOString()
        };

        dMen.push(newMan);
        localStorage.setItem('zain_delivery_men', JSON.stringify(dMen));
        if (typeof window.saveDeliveryMen === 'function') {
            saveDeliveryMen(dMen).catch(err => console.warn('Failed to save delivery men to remote:', err));
        }
        if (typeof window.loadDeliveryMen === 'function') window.loadDeliveryMen();
        alert(`✅ تم تسجيل المندوب "${name}" بنجاح!`);
    };
}

// ---- Download Online Order Invoice as PDF ----
window.downloadInvoicePDF = (orderId) => {
    const orders = JSON.parse(localStorage.getItem('zain_online_orders')) || [];
    const order  = orders.find(o => o.id === orderId);
    if (!order) { alert('لم يتم العثور على الطلب!'); return; }

    const config       = JSON.parse(localStorage.getItem('zain_delivery_config') || '{}');
    const base         = config.base  !== undefined ? config.base  : 10;
    const perKm        = config.perKm !== undefined ? config.perKm : 7;
    const shipping     = order.shippingCost || 0;
    const subtotal     = order.subtotal  || (order.total - shipping);
    const total        = order.total;
    const gov          = order.governorate || order.shippingArea || order.customer.address.split(' - ')[0] || '—';
    const km           = order.shippingKm || 0;
    const shipDetails  = order.shippingDetails || '';

    const statusMap = {
        pending:      '⚠️ قيد الانتظار',
        delivered:    '✅ تم التوصيل',
        not_received: '❌ لم يستلم',
        cancelled:    '🚫 ملغي'
    };

    const itemsRows = order.items.map((item, idx) => `
        <tr style="background:${idx % 2 === 0 ? '#f9fafb' : '#fff'}">
            <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; font-weight:600;">${item.name}</td>
            <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">${item.qty}</td>
            <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">${item.price.toLocaleString()} ج.م</td>
            <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; text-align:center; font-weight:700; color:#059669;">${(item.price * item.qty).toLocaleString()} ج.م</td>
        </tr>
    `).join('');

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>فاتورة ${order.id} - عطور زين المحمدي</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Cairo',Arial,sans-serif;background:#f3f4f6;direction:rtl;text-align:right;padding:20px}
.wrap{max-width:700px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1)}
.inv-head{background:linear-gradient(135deg,#1a1a2e,#16213e);color:#fff;padding:28px 32px;display:flex;justify-content:space-between;align-items:center}
.brand h1{font-size:22px;color:#d4af37;margin-bottom:4px}
.brand p{font-size:11px;color:#94a3b8}
.inv-meta{text-align:left}
.inv-meta h2{font-size:15px;color:#d4af37;margin-bottom:6px}
.inv-meta p{font-size:11px;color:#cbd5e1;line-height:1.6}
.inv-body{padding:28px 32px}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;padding-bottom:20px;border-bottom:2px dashed #e5e7eb}
.info-box h4{font-size:11px;color:#6b7280;letter-spacing:.5px;margin-bottom:10px;border-right:3px solid #d4af37;padding-right:8px}
.info-box p{font-size:13px;color:#374151;line-height:1.9}
table{width:100%;border-collapse:collapse;margin-bottom:20px}
th{background:#1a1a2e;color:#d4af37;padding:11px 14px;font-size:12px;font-weight:700}
td{font-size:13px}
.totals{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin-bottom:20px}
.t-row{display:flex;justify-content:space-between;font-size:13px;color:#374151;margin-bottom:6px}
.t-final{display:flex;justify-content:space-between;font-size:17px;font-weight:800;color:#d4af37;border-top:2px solid #d4af37;padding-top:10px;margin-top:6px}
.status-badge{display:inline-block;padding:3px 12px;border-radius:20px;font-size:12px;font-weight:700;background:rgba(212,175,55,0.1);border:1px solid rgba(212,175,55,0.3);color:#d4af37}
.footer{background:#f9fafb;border-top:3px solid #d4af37;padding:16px 32px;text-align:center;font-size:12px;color:#6b7280;line-height:1.8}
.no-print{text-align:center;margin-top:20px}
.print-btn{background:#d4af37;color:#111;border:none;padding:12px 35px;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;font-family:'Cairo',sans-serif}
@media print{.no-print{display:none!important}body{padding:0;background:#fff}}
</style>
</head>
<body>
<div class="wrap">
  <div class="inv-head">
    <div class="brand"><h1>🌸 عطور زين المحمدي</h1><p>عالم من الأناقة والجاذبية</p></div>
    <div class="inv-meta">
      <h2>فاتورة طلب إلكتروني</h2>
      <p>رقم: ${order.id}<br>التاريخ: ${order.date}<br>الحالة: <span class="status-badge">${statusMap[order.status] || order.status}</span></p>
    </div>
  </div>
  <div class="inv-body">
    <div class="info-grid">
      <div class="info-box">
        <h4>بيانات العميل</h4>
        <p>
          <strong>الاسم:</strong> ${order.customer.name}<br>
          <strong>الهاتف:</strong> ${order.customer.phone}<br>
          ${order.customer.email && order.customer.email !== '—' ? `<strong>البريد:</strong> ${order.customer.email}<br>` : ''}
        </p>
      </div>
      <div class="info-box">
        <h4>تفاصيل التوصيل</h4>
        <p>
          <strong>المحافظة:</strong> ${gov}<br>
          <strong>العنوان:</strong> ${order.customer.address}<br>
          ${order.customer.location ? `<strong>الموقع GPS:</strong> <a href="${order.customer.location}" style="color:#d4af37;">عرض الخريطة</a>` : ''}
        </p>
      </div>
    </div>
    <table>
      <thead><tr><th>اسم المنتج</th><th style="text-align:center">الكمية</th><th style="text-align:center">سعر الوحدة</th><th style="text-align:center">الإجمالي</th></tr></thead>
      <tbody>${itemsRows}</tbody>
    </table>
    <div class="totals">
      <div class="t-row"><span>إجمالي المنتجات:</span><span>${subtotal.toLocaleString()} ج.م</span></div>
      ${shipping > 0 ? `
        <div class="t-row"><span>🚚 رسوم التوصيل الأساسية:</span><span>${base} ج.م</span></div>
        ${km > 0 ? `<div class="t-row"><span>📍 المسافة ${km} كم &times; ${perKm} ج.م:</span><span>${km * perKm} ج.م</span></div>` : ''}
        <div class="t-row" style="font-weight:700; border-top:1px solid #e5e7eb; padding-top:6px; margin-top:2px;"><span>🚚 إجمالي الشحن (${gov}):</span><span style="color:#d4af37;">${shipping} ج.م</span></div>
      ` : ''}
      <div class="t-final"><span>💰 الإجمالي الكلي:</span><span>${total.toLocaleString()} ج.م</span></div>
    </div>
    <div style="background:rgba(212,175,55,0.05);border:1px dashed #d4af37;border-radius:8px;padding:14px;text-align:center;font-size:13px;color:#6b7280;">
      <strong style="color:#d4af37;font-size:14px;">🚚 سيتم التواصل معك عند استلام المندوب المنتج</strong>
    </div>
  </div>
  <div class="footer">
    <p>🌸 شكراً لاختياركم عطور زين المحمدي — عالم العطور الفاخرة</p>
    <p>هذا المستند فاتورة رسمية ممثوقة | احتفظ بها لحين التسليم</p>
  </div>
</div>
<div class="no-print" style="margin:20px auto; max-width:700px;">
  <button class="print-btn" onclick="window.print()">🖨️ طباعة / حفظ كـ PDF</button>
</div>
</body></html>`;

    const win = window.open('', '_blank', 'width=820,height=900');
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 600);
};

// ---- Delivery Config: Save & Load ----
window.saveDeliveryConfig = () => {
    const base  = parseInt(document.getElementById('delivery-base-input').value)  || 10;
    const perKm = parseInt(document.getElementById('delivery-perkm-input').value) || 7;
    localStorage.setItem('zain_delivery_config', JSON.stringify({ base, perKm }));
    alert(`✅ تم حفظ إعدادات التوصيل:\n🚚 رسوم التوصيل الأساسية: ${base} ج.م\n📍 سعر الكيلومتر: ${perKm} ج.م/كم\n\nسيطبق تلقائياً على المتجر الإلكتروني فوراً.`);
};

// Live preview update for delivery settings card
document.addEventListener('input', (e) => {
    if (e.target.id === 'delivery-base-input' || e.target.id === 'delivery-perkm-input') {
        const base  = parseInt(document.getElementById('delivery-base-input')?.value)  || 10;
        const perKm = parseInt(document.getElementById('delivery-perkm-input')?.value) || 7;
        const prevBase  = document.getElementById('preview-base');
        const prevKm    = document.getElementById('preview-km');
        const prevTotal = document.getElementById('preview-total');
        if (prevBase)  prevBase.innerText  = base;
        if (prevKm)    prevKm.innerText    = perKm;
        if (prevTotal) prevTotal.innerText = base + (8 * perKm);
    }
});

// Load saved delivery config into inputs on page load
(function initDeliveryConfigUI() {
    const config = JSON.parse(localStorage.getItem('zain_delivery_config') || '{}');
    const base   = config.base  !== undefined ? config.base  : 10;
    const perKm  = config.perKm !== undefined ? config.perKm : 7;
    const bEl = document.getElementById('delivery-base-input');
    const kEl = document.getElementById('delivery-perkm-input');
    const pT  = document.getElementById('preview-total');
    const pB  = document.getElementById('preview-base');
    const pK  = document.getElementById('preview-km');
    if (bEl) bEl.value = base;
    if (kEl) kEl.value = perKm;
    if (pB)  pB.innerText  = base;
    if (pK)  pK.innerText  = perKm;
    if (pT)  pT.innerText  = base + (8 * perKm);
})();

document.addEventListener('DOMContentLoaded', () => {
    // 1. Navigation Logic
    const navItems = document.querySelectorAll('.nav-item');
    const sections = document.querySelectorAll('.content-section');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetId = item.getAttribute('data-target');
            // Guard: logout button has no data-target, skip section switching
            if (!targetId) return;

            // Remove active class from all nav items
            navItems.forEach(nav => nav.classList.remove('active'));
            // Add active class to clicked item
            item.classList.add('active');

            // Hide all sections
            sections.forEach(sec => sec.classList.remove('active'));
            // Show target section
            const targetSection = document.getElementById(targetId);
            if (targetSection) targetSection.classList.add('active');

            // Compile dynamic report whenever Manager enters Reports section
            if (targetId === 'reports-section') {
                generateSalesReport();
                generateDeliveryReport();
            }
        });
    });

    // Make stat cards clickable
    const statCards = document.querySelectorAll('.stat-card.clickable');
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const targetId = card.getAttribute('data-target');
            const targetNav = document.querySelector(`.nav-item[data-target="${targetId}"]`);
            if (targetNav) {
                targetNav.click(); // Trigger the click on the corresponding nav item
            }
        });
    });

    // Attach a direct click listener to the add-delivery-man button
    const btnAddDeliveryMan = document.getElementById('btn-add-delivery-man');
    if (btnAddDeliveryMan) {
        btnAddDeliveryMan.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof window.openAddDeliveryManModal === 'function') {
                openAddDeliveryManModal();
            } else {
                alert('حدث خطأ: لا يمكن فتح نموذج إضافة المندوب. تأكد من تحميل dashboard.js');
            }
        });
    }

    // 2. Chart.js Initialization (wrapped in try/catch to prevent crash if CDN fails)
    try {
        Chart.defaults.color = '#94a3b8';
        Chart.defaults.font.family = "'Cairo', sans-serif";

        const salesCtx = document.getElementById('salesChart');
        if (salesCtx) {
            new Chart(salesCtx.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'],
                    datasets: [{
                        label: 'المبيعات (ج.م)',
                        data: [1200, 1900, 800, 1500, 2200, 3000, 3450],
                        backgroundColor: 'rgba(212, 175, 55, 0.8)',
                        borderColor: '#d4af37',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { beginAtZero: true, grid: { color: '#334155' } },
                        x: { grid: { display: false } }
                    }
                }
            });
        }

        const topProductsCtx = document.getElementById('topProductsChart');
        if (topProductsCtx) {
            new Chart(topProductsCtx.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: ['عطر العود الملكي', 'ورد طائفي', 'مسك الغزال', 'أخرى'],
                    datasets: [{
                        data: [45, 25, 20, 10],
                        backgroundColor: ['#d4af37', '#fcd34d', '#1e293b', '#3b82f6'],
                        borderColor: '#0f172a',
                        borderWidth: 2
                    }]
                },
                options: {
                    responsive: true,
                    plugins: { legend: { position: 'bottom', labels: { color: '#f8fafc' } } },
                    cutout: '70%'
                }
            });
        }
    } catch (chartErr) {
        console.warn('⚠️ Chart.js failed to load (CDN issue or offline):', chartErr);
    }

    // 3. POS Interaction Logic
    let invoiceArray = [];
    const invoiceItemsContainer = document.getElementById('invoice-items-container');
    const invoiceSubtotalEl = document.getElementById('invoice-subtotal');
    const invoiceTotalEl = document.getElementById('invoice-total');
    const invoiceDiscountEl = document.getElementById('invoice-discount');

    function updateInvoiceUI() {
        if (invoiceArray.length === 0) {
            invoiceItemsContainer.innerHTML = '<div style="text-align:center; color: var(--text-muted); padding: 20px;">الرجاء اختيار منتجات لإضافتها للفاتورة</div>';
            invoiceSubtotalEl.innerText = '0 ج.م';
            invoiceTotalEl.innerText = '0 ج.م';
            return;
        }

        invoiceItemsContainer.innerHTML = '';
        let subtotal = 0;

        invoiceArray.forEach((item, index) => {
            const itemTotal = item.price * item.qty;
            subtotal += itemTotal;

            const itemEl = document.createElement('div');
            itemEl.className = 'invoice-item';
            itemEl.innerHTML = `
                <div class="item-info" style="flex:1;">
                    <h4>${item.name}</h4>
                    <p style="margin-top:4px;">${item.price} ج.م x <input type="number" min="1" value="${item.qty}" style="width:65px; background:var(--bg-color); border:1px solid var(--border-color); color:var(--text-main); text-align:center; border-radius:4px; padding:4px; outline:none;" onchange="updateQty(${index}, this.value)" oninput="updateQty(${index}, this.value)"></p>
                </div>
                <div class="item-total" style="display:flex; align-items:center; gap:10px;">
                    <span style="font-weight:bold; color:var(--gold-primary);">${itemTotal} ج.م</span>
                    <button class="icon-btn delete" style="width:28px; height:28px; font-size:12px;" onclick="removeItem(${index})"><i class="fas fa-trash"></i></button>
                </div>
            `;
            invoiceItemsContainer.appendChild(itemEl);
        });

        invoiceSubtotalEl.innerText = subtotal + ' ج.م';
        
        const discount = parseFloat(invoiceDiscountEl.value) || 0;
        const total = subtotal - discount;
        invoiceTotalEl.innerText = (total > 0 ? total : 0) + ' ج.م';
    }

    // Global functions for inline HTML events
    window.updateQty = (index, newQty) => {
        if (newQty < 1) newQty = 1;
        invoiceArray[index].qty = parseInt(newQty);
        updateInvoiceUI();
    };

    window.removeItem = (index) => {
        invoiceArray.splice(index, 1);
        updateInvoiceUI();
    };

    invoiceDiscountEl.addEventListener('input', updateInvoiceUI);

    // Dynamic search input for POS products
    const posSearchInput = document.querySelector('.pos-products .search-bar input');
    if (posSearchInput) {
        posSearchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            renderPOSGrid(query);
        });
    }

    // Handle Payment Method dropdown
    const paymentMethodSelect = document.getElementById('payment-method-select');
    const transferProofInput = document.getElementById('transfer-proof');
    
    paymentMethodSelect.addEventListener('change', (e) => {
        if (e.target.value === 'transfer') {
            transferProofInput.style.display = 'block';
            transferProofInput.focus();
        } else {
            transferProofInput.style.display = 'none';
        }
    });

    // Sync customer info to the printable invoice header
    const customerNameInput = document.getElementById('customer-name');
    const customerPhoneInput = document.getElementById('customer-phone');
    const displayCustomerName = document.getElementById('display-customer-name');
    const displayCustomerPhone = document.getElementById('display-customer-phone');
    const invoiceCustomerInfo = document.getElementById('invoice-customer-info');

    function syncCustomerInfo() {
        const nameVal = customerNameInput.value.trim();
        const phoneVal = customerPhoneInput.value.trim();
        
        displayCustomerName.innerText = nameVal;
        displayCustomerPhone.innerText = phoneVal;

        if (nameVal || phoneVal) {
            invoiceCustomerInfo.style.display = 'block';
        } else {
            invoiceCustomerInfo.style.display = 'none';
        }
    }

    customerNameInput.addEventListener('input', syncCustomerInfo);
    customerPhoneInput.addEventListener('input', syncCustomerInfo);

    // Helper to format WhatsApp phone number (especially for Egypt)
    function formatEgyptianWhatsAppNumber(phone) {
        let clean = phone.replace(/[^0-9]/g, '');
        if (clean.startsWith('0020')) {
            clean = clean.substring(4);
        } else if (clean.startsWith('00')) {
            clean = clean.substring(2);
        }
        
        if (clean.startsWith('01') && clean.length === 11) {
            clean = '2' + clean;
        } else if (clean.startsWith('1') && clean.length === 10) {
            clean = '20' + clean;
        }
        return clean;
    }

    // Dedicated WhatsApp sending function
    window.sendWhatsAppInvoice = () => {
        if (invoiceArray.length === 0) {
            alert('الفاتورة فارغة، الرجاء إضافة منتجات أولاً!');
            return;
        }

        const customerName = customerNameInput.value.trim();
        const customerPhone = customerPhoneInput.value.trim();
        
        if (!customerPhone) {
            alert('الرجاء إدخال رقم هاتف العميل أولاً!');
            customerPhoneInput.focus();
            return;
        }

        const cleanPhone = formatEgyptianWhatsAppNumber(customerPhone);
        if (cleanPhone.length < 10) {
            alert('الرجاء إدخال رقم هاتف صحيح للعميل!');
            customerPhoneInput.focus();
            return;
        }

        const invoiceHeader = document.querySelector('.invoice-header h3');
        const invoiceTitle = invoiceHeader ? invoiceHeader.innerText.trim() : 'فاتورة زين للعطور';

        let msg = `*✨ ${invoiceTitle} ✨*\n\n`;
        if (customerName) {
            msg += `مرحباً أ/ *${customerName}*، شكراً لشرائك وثقتك بـ *زين للعطور*! 🌸\n\n`;
        } else {
            msg += `مرحباً عميلنا العزيز، شكراً لشرائك وثقتك بـ *زين للعطور*! 🌸\n\n`;
        }
        
        msg += `📝 *تفاصيل الفاتورة:*\n`;
        msg += `----------------------------------------\n`;
        invoiceArray.forEach((item, idx) => {
            msg += `${idx + 1}. *${item.name}*\n   الكمية: ${item.qty} × ${item.price} ج.م | *${item.price * item.qty} ج.م*\n`;
        });
        msg += `----------------------------------------\n`;
        
        const subtotal = invoiceArray.reduce((acc, item) => acc + (item.price * item.qty), 0);
        const discount = parseFloat(invoiceDiscountEl.value) || 0;
        const total = subtotal - discount;
        
        if (discount > 0) {
            msg += `*الخصم:* ${discount} ج.م\n`;
        }
        msg += `💰 *الإجمالي المطلوب:* *${total > 0 ? total : 0} ج.م*\n`;
        msg += `💳 *طريقة الدفع:* ${paymentMethodSelect.value === 'cash' ? 'نقدي (كاش)' : 'تحويل بنكي'}\n`;
        
        if (paymentMethodSelect.value === 'transfer' && transferProofInput.value.trim()) {
            msg += `📄 *إثبات التحويل:* ${transferProofInput.value.trim()}\n`;
        }
        
        msg += `\n📍 *زين للعطور - عالم من الأناقة والجاذبية*\n`;
        msg += `📞 للتواصل والاستفسار: *01028456502*\n`;
        msg += `نسعد بخدمتك دائماً! ❤️`;

        const encodedMsg = encodeURIComponent(msg);
        const waUrl = `https://wa.me/${cleanPhone}?text=${encodedMsg}`;
        
        const waWindow = window.open(waUrl, '_blank');
        if (!waWindow) {
            alert('⚠️ تم حظر فتح الواتساب بواسطة متصفحك. يرجى السماح بالنوافذ المنبثقة (Popups) لهذا الموقع لتتمكن من إرسال الرسائل تلقائياً.');
        }
    };

    // Handle Printing and Saving Invoice
    window.processInvoice = () => {
        if (invoiceArray.length === 0) {
            alert('الفاتورة فارغة، الرجاء إضافة منتجات أولاً!');
            return;
        }

        const customerName = customerNameInput.value.trim();
        const customerPhone = customerPhoneInput.value.trim();
        
        if (!customerName || !customerPhone) {
            const confirmProceed = confirm('لم تقم بإدخال اسم العميل أو رقم هاتفه. هل تريد المتابعة بدون إرسال نسخة للعميل؟');
            if (!confirmProceed) return;
        }

        // Calculate dynamic totals
        const subtotal = invoiceArray.reduce((acc, item) => acc + (item.price * item.qty), 0);
        const discount = parseFloat(invoiceDiscountEl.value) || 0;
        const total = subtotal - discount;
        const finalTotal = total > 0 ? total : 0;

        // 1. Save / Print on Device
        window.print(); // This opens the browser's print dialog (can be saved as PDF)

        // 2. Send via WhatsApp (if phone exists)
        if (customerPhone) {
            sendWhatsAppInvoice();
        }

        // 3. Subtract Sold Quantities Dynamically from Products (Deducted from Showroom/Store stock)
        const invoiceNum = `INV-00${invoiceCounter++}`;
        
        let posSales = JSON.parse(localStorage.getItem('zain_pos_sales')) || [];
        
        invoiceArray.forEach(item => {
            const product = productsArray.find(p => p.name === item.name);
            if (product) {
                const oldStock = product.showroomStock;
                product.showroomStock = Math.max(0, product.showroomStock - item.qty);
                product.lastUpdate = getFormattedNow();
                
                logHistory(product.name, 'op-sell', `${oldStock} ➔ ${product.showroomStock}`, `عملية بيع من المعرض (فاتورة رقم #${invoiceNum})`);
                
                // Track POS sales for the Manager exclusive Report
                posSales.push({
                    productId: product.id,
                    productName: product.name,
                    qty: item.qty,
                    price: item.price,
                    date: getFormattedNow(),
                    invoiceNum: invoiceNum
                });
            }
        });
        localStorage.setItem('zain_pos_sales', JSON.stringify(posSales));

        // 4. Update sales metrics on Home screen dynamically
        updateSalesMetrics(finalTotal);

        // 5. Add to Recent Sales list dynamically
        addRecentSale(invoiceNum, invoiceArray, finalTotal);

        // 6. Refresh all tables and lists in POS grid
        renderAllTables();

        // 7. Send invoice email to owner
        const itemsList = invoiceArray.map(i => `${i.name} × ${i.qty} = ${i.price * i.qty} ج.م`).join('\n');
        sendInvoiceEmailToOwner({
            invoiceNum:    invoiceNum,
            customerName:  customerName || 'عميل غير مسجل',
            customerPhone: customerPhone || '---',
            itemsList:     itemsList,
            subtotal:      subtotal,
            discount:      discount,
            total:         finalTotal,
            paymentMethod: paymentMethodSelect.value === 'cash' ? 'نقدي (كاش)' : 'تحويل بنكي',
            orderType:     'معرض POS',
            orderDate:     getFormattedNow()
        });

        // Reset POS Invoice panel
        invoiceArray = [];
        updateInvoiceUI();
        customerNameInput.value = '';
        customerPhoneInput.value = '';
        transferProofInput.value = '';
        document.getElementById('invoice-discount').value = '0';
        syncCustomerInfo(); // Hide the header info block
        
        alert(`✅ تم حفظ الفاتورة بالرقم (#${invoiceNum}) وتسجيل البيع وتعديل مخزون المعرض بنجاح!`);
    };

    // ---- POS Invoice PDF Download ----
    window.downloadPOSInvoicePDF = () => {
        if (invoiceArray.length === 0) {
            alert('⚠️ الفاتورة فارغة! أضف منتجات أولاً.');
            return;
        }

        const custName  = customerNameInput  ? customerNameInput.value.trim()  : '';
        const custPhone = customerPhoneInput ? customerPhoneInput.value.trim() : '';
        const subtotal  = invoiceArray.reduce((acc, i) => acc + i.price * i.qty, 0);
        const discount  = parseFloat(invoiceDiscountEl ? invoiceDiscountEl.value : 0) || 0;
        const total     = Math.max(0, subtotal - discount);
        const payMethod = paymentMethodSelect && paymentMethodSelect.value === 'transfer' ? 'تحويل بنكي' : 'نقدي (كاش)';
        const invNum    = `INV-PREV-${Date.now()}`;
        const now       = new Date();
        const dateStr   = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

        const itemsRows = invoiceArray.map((item, idx) => `
            <tr style="background:${idx % 2 === 0 ? '#f9fafb' : '#fff'}">
                <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; font-weight:600;">${item.name}</td>
                <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">${item.qty}</td>
                <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; text-align:center;">${item.price.toLocaleString()} ج.م</td>
                <td style="padding:10px 14px; border-bottom:1px solid #e5e7eb; text-align:center; font-weight:700; color:#059669;">${(item.price * item.qty).toLocaleString()} ج.م</td>
            </tr>
        `).join('');

        const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<title>فاتورة معرض - عطور زين المحمدي</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Cairo',Arial,sans-serif;background:#f3f4f6;direction:rtl;text-align:right;padding:20px}
.wrap{max-width:700px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.1)}
.inv-head{background:linear-gradient(135deg,#1a1a2e,#16213e);color:#fff;padding:28px 32px;display:flex;justify-content:space-between;align-items:center}
.brand h1{font-size:22px;color:#d4af37;margin-bottom:4px}
.brand p{font-size:11px;color:#94a3b8}
.inv-meta{text-align:left}
.inv-meta h2{font-size:15px;color:#d4af37;margin-bottom:6px}
.inv-meta p{font-size:11px;color:#cbd5e1;line-height:1.6}
.inv-body{padding:28px 32px}
.info-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-bottom:24px;padding-bottom:20px;border-bottom:2px dashed #e5e7eb}
.info-box h4{font-size:11px;color:#6b7280;letter-spacing:.5px;margin-bottom:10px;border-right:3px solid #d4af37;padding-right:8px}
.info-box p{font-size:13px;color:#374151;line-height:1.9}
table{width:100%;border-collapse:collapse;margin-bottom:20px}
th{background:#1a1a2e;color:#d4af37;padding:11px 14px;font-size:12px;font-weight:700}
td{font-size:13px}
.totals{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin-bottom:20px}
.t-row{display:flex;justify-content:space-between;font-size:13px;color:#374151;margin-bottom:6px}
.t-final{display:flex;justify-content:space-between;font-size:17px;font-weight:800;color:#d4af37;border-top:2px solid #d4af37;padding-top:10px;margin-top:6px}
.footer{background:#f9fafb;border-top:3px solid #d4af37;padding:16px 32px;text-align:center;font-size:12px;color:#6b7280;line-height:1.8}
.no-print{text-align:center;margin-top:20px}
.print-btn{background:#d4af37;color:#111;border:none;padding:12px 35px;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;font-family:'Cairo',sans-serif}
@media print{.no-print{display:none!important}body{padding:0;background:#fff}}
</style>
</head>
<body>
<div class="wrap">
  <div class="inv-head">
    <div class="brand"><h1>🌸 عطور زين المحمدي</h1><p>عالم من الأناقة والجاذبية</p></div>
    <div class="inv-meta">
      <h2>فاتورة معرض POS</h2>
      <p>رقم: ${invNum}<br>التاريخ: ${dateStr}</p>
    </div>
  </div>
  <div class="inv-body">
    <div class="info-grid">
      <div class="info-box">
        <h4>بيانات العميل</h4>
        <p>
          <strong>الاسم:</strong> ${custName || '— بدون اسم'}<br>
          <strong>الهاتف:</strong> ${custPhone || '—'}
        </p>
      </div>
      <div class="info-box">
        <h4>تفاصيل الفاتورة</h4>
        <p>
          <strong>نوع الدفع:</strong> ${payMethod}<br>
          <strong>مكان البيع:</strong> معرض POS
        </p>
      </div>
    </div>
    <table>
      <thead><tr><th>اسم المنتج</th><th style="text-align:center">الكمية</th><th style="text-align:center">سعر الوحدة</th><th style="text-align:center">الإجمالي</th></tr></thead>
      <tbody>${itemsRows}</tbody>
    </table>
    <div class="totals">
      <div class="t-row"><span>إجمالي قبل الخصم:</span><span>${subtotal.toLocaleString()} ج.م</span></div>
      ${discount > 0 ? `<div class="t-row"><span>الخصم:</span><span style="color:#ef4444">- ${discount.toLocaleString()} ج.م</span></div>` : ''}
      <div class="t-final"><span>💰 الإجمالي المدفوع:</span><span>${total.toLocaleString()} ج.م</span></div>
    </div>
  </div>
  <div class="footer">
    <p>🌸 شكراً لاختياركم عطور زين المحمدي — عالم العطور الفاخرة</p>
    <p>hdدا المستند فاتورة رسمية ممثوقة من معرض عطور زين المحمدي</p>
  </div>
</div>
<div class="no-print">
  <button class="print-btn" onclick="window.print()">🖨️ طباعة / حفظ كـ PDF</button>
</div>
</body></html>`;

        const win = window.open('', '_blank', 'width=820,height=900');
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 600);
    };

    // Helper function to adjust inventory stock dynamically (Incoming / Outgoing manual supplies)
    window.adjustStock = (productName, action, unitPrice, button) => {
        const product = productsArray.find(p => p.name === productName);
        if (!product) return;

        const warehouseOpt = prompt(`أين تريد إجراء التعديل لمنتج "${productName}"؟\n1 - المخزن الرئيسي (الحالي: ${product.mainStock} وحدة)\n2 - المعرض / المحل (الحالي: ${product.showroomStock} وحدة)\n\nأدخل الرقم (1 أو 2):`);
        if (!warehouseOpt) return;

        let targetField = '';
        let targetWarehouseName = '';
        if (warehouseOpt.trim() === '1') {
            targetField = 'mainStock';
            targetWarehouseName = 'المخزن الرئيسي';
        } else if (warehouseOpt.trim() === '2') {
            targetField = 'showroomStock';
            targetWarehouseName = 'معرض العرض';
        } else {
            alert('⚠️ خيار غير صحيح! الرجاء كتابة 1 أو 2 فقط.');
            return;
        }

        const actionText = action === 'add' ? 'إضافة كمية إلى' : 'خصم كمية من';
        const promptMsg = `أدخل الكمية المراد ${action === 'add' ? 'إضافتها إلى' : 'خصمها من'} مخزون [${targetWarehouseName}] لمنتج "${productName}":`;
        const qtyStr = prompt(promptMsg);
        
        if (qtyStr === null) return; // User cancelled
        
        const qty = parseInt(qtyStr.trim());
        if (isNaN(qty) || qty <= 0) {
            alert('⚠️ الرجاء إدخال عدد صحيح أكبر من الصفر!');
            return;
        }

        const currentQty = product[targetField];
        let newQty = currentQty;

        if (action === 'add') {
            newQty = currentQty + qty;
            product[targetField] = newQty;
            product.lastUpdate = getFormattedNow();
            renderAllTables();
            logHistory(productName, 'op-add', `${currentQty} ➔ ${newQty}`, `وارد مخزني مباشر إلى [${targetWarehouseName}] (توريد كمية)`);
        } else {
            if (qty > currentQty) {
                alert(`⚠️ الكمية المراد خصمها (${qty}) أكبر من المتوفر حالياً في [${targetWarehouseName}] (${currentQty})!`);
                return;
            }
            newQty = currentQty - qty;
            product[targetField] = newQty;
            product.lastUpdate = getFormattedNow();
            renderAllTables();
            logHistory(productName, 'op-edit', `${currentQty} ➔ ${newQty}`, `صادر مخزني يدوي من [${targetWarehouseName}] (خصم كمية)`);
        }

        alert(`✅ تم تحديث المخزون بنجاح!\nالكمية الجديدة لـ "${productName}" في [${targetWarehouseName}] هي: ${newQty} وحدة.`);
    };

    // 4. Dynamic Products State & Render System (Supports 50,000+ items seamlessly)
    let productsArray = JSON.parse(localStorage.getItem('zain_products'));
    if (!productsArray || productsArray.length === 0) {
        productsArray = [
            { id: 'SKU-1001', name: 'عطر العود الملكي', price: 120, category: 'عطور شرقية', mainStock: 12000, showroomStock: 45, barcode: '123456789', lastUpdate: '2026-05-19 10:30', image: 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=600' },
            { id: 'SKU-1002', name: 'مسك الغزال', price: 80, category: 'مسك', mainStock: 8500, showroomStock: 5, barcode: '987654321', lastUpdate: '2026-05-18 14:20', image: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?q=80&w=600' },
            { id: 'SKU-1003', name: 'عنبر أصيل', price: 50, category: 'عطور زيتية', mainStock: 15000, showroomStock: 80, barcode: '456123789', lastUpdate: '2026-05-19 09:15', image: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=600' },
            { id: 'SKU-1004', name: 'ورد طائفي', price: 90, category: 'عطور طبيعية', mainStock: 6000, showroomStock: 30, barcode: '789123456', lastUpdate: '2026-05-17 11:00', image: 'https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=600' }
        ];

        // Programmatically generate 50+ items to showcase high-performance pagination
        const categories = ['عطور شرقية', 'مسك', 'عطور زيتية', 'عطور طبيعية'];
        const names = ['عطر العود الملكي', 'مسك الغزال', 'عنبر أصيل', 'ورد طائفي', 'ياسمين الشام', 'عطر الهيل', 'خشب الصندل', 'مسك الرمان', 'لافندر فرنسي', 'زعفران ممتاز', 'دهن عود قديم', 'أوركيد ساحر', 'الفل الجبلي', 'مسك الطهارة'];
        const images = [
            'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=600',
            'https://images.unsplash.com/photo-1594035910387-fea47794261f?q=80&w=600',
            'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?q=80&w=600',
            'https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=600'
        ];
        for (let i = 5; i <= 60; i++) {
            const cat = categories[i % categories.length];
            const namePrefix = names[i % names.length];
            productsArray.push({
                id: `SKU-${1000 + i}`,
                name: `${namePrefix} - فئة ${i}`,
                price: 60 + (i % 10) * 15,
                category: cat,
                mainStock: Math.floor(100 + Math.random() * 500),
                showroomStock: Math.floor(5 + Math.random() * 30),
                barcode: (99887700 + i).toString(),
                lastUpdate: '2026-05-19 12:00',
                image: images[i % images.length]
            });
        }
        localStorage.setItem('zain_products', JSON.stringify(productsArray));
    }

    const productsTableBody = document.querySelector('#products-section table tbody');
    const inventoryTableBody = document.querySelector('#inventory-section table tbody');
    const posProductsGrid = document.querySelector('.products-grid');

    // Pagination State
    let productsCurrentPage = 1;
    const productsPageSize = 10;
    let inventoryCurrentPage = 1;
    const inventoryPageSize = 10;

    // Helper function to get current time formatted in Arabic style
    function getFormattedNow() {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }

    // Dynamic History Logging
    window.logHistory = (productName, opClass, qtyChange, notes) => {
        const historyTbody = document.querySelector('#history-section table tbody');
        if (historyTbody) {
            const tr = document.createElement('tr');
            let badgeText = 'بيع';
            let badgeStyle = '';
            
            if (opClass === 'op-add') {
                badgeText = 'وارد مخزني';
            } else if (opClass === 'op-edit') {
                badgeText = 'صادر/تعديل';
                badgeStyle = 'style="background-color: rgba(239, 68, 68, 0.1); color: var(--danger);"';
            } else if (opClass === 'op-transfer') {
                badgeText = 'تحويل مخزني';
                badgeStyle = 'style="background-color: rgba(59, 130, 246, 0.1); color: var(--info);"';
            } else if (opClass === 'op-audit') {
                badgeText = 'جرد مخزني';
                badgeStyle = 'style="background-color: rgba(245, 158, 11, 0.1); color: var(--warning);"';
            }
            
            tr.innerHTML = `
                <td>${getFormattedNow()}</td>
                <td style="font-weight: 600;">${productName}</td>
                <td><span class="badge-op ${opClass}" ${badgeStyle}>${badgeText}</span></td>
                <td dir="ltr" style="text-align: right;">${qtyChange}</td>
                <td>المدير</td>
                <td style="color: var(--text-muted); font-size: 13px;">${notes}</td>
            `;
            historyTbody.insertBefore(tr, historyTbody.firstChild);
        }
    };

    // Render POS Grid dynamically with search filter support (Showroom Stock)
    window.renderPOSGrid = (query = '') => {
        if (!posProductsGrid) return;
        posProductsGrid.innerHTML = '';
        
        const filtered = productsArray.filter(prod => 
            prod.name.toLowerCase().includes(query) || 
            prod.category.toLowerCase().includes(query) ||
            prod.id.toLowerCase().includes(query)
        );

        if (filtered.length === 0) {
            posProductsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align:center; color: var(--text-muted); padding:20px;">لا توجد منتجات مطابقة للبحث</div>';
            return;
        }

        filtered.forEach(prod => {
            const itemDiv = document.createElement('div');
            itemDiv.className = 'pos-item';
            if (prod.showroomStock === 0) {
                itemDiv.style.opacity = '0.5';
                itemDiv.style.cursor = 'not-allowed';
            }
            itemDiv.innerHTML = `
                <img src="${prod.image || 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=600'}" style="width: 100%; height: 90px; object-fit: cover; border-radius: 8px; margin-bottom: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <h4 style="font-size:13px; margin-bottom:4px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${prod.name}">${prod.name}</h4>
                <p style="color: var(--success); font-weight:bold; font-size:13px; margin-bottom:2px;">${prod.price} ج.م</p>
                <small style="color:var(--text-muted); font-size:11px;">المعرض: ${prod.showroomStock} وحدة</small>
            `;
            
            if (prod.showroomStock > 0) {
                itemDiv.addEventListener('click', () => {
                    addToInvoice(prod.name, prod.price);
                });
            } else {
                itemDiv.addEventListener('click', () => {
                    alert(`⚠️ منتج "${prod.name}" غير متوفر في معرض العرض حالياً!`);
                });
            }
            posProductsGrid.appendChild(itemDiv);
        });
    };

    // Render all tables in dashboard with full high-performance pagination
    window.renderAllTables = () => {
        const role = sessionStorage.getItem('user_role');
        const canAdd = role === 'manager' || localStorage.getItem('zain_perm_add-product') !== 'false';
        const canDelete = role === 'manager' || localStorage.getItem('zain_perm_delete-product') !== 'false';

        // Save live products array to localStorage for full data sync with storefront
        localStorage.setItem('zain_products', JSON.stringify(productsArray));

        // Compute whole inventory summary values
        let sumMainStock = 0;
        let sumShowroomStock = 0;
        let sumTotalValue = 0;
        let countAvailable = 0;
        let countLow = 0;
        let countOut = 0;

        productsArray.forEach(p => {
            sumMainStock += p.mainStock;
            sumShowroomStock += p.showroomStock;
            sumTotalValue += ((p.mainStock + p.showroomStock) * p.price);

            const totalStock = p.mainStock + p.showroomStock;
            if (totalStock === 0) {
                countOut++;
            } else if (totalStock <= 15) {
                countLow++;
            } else {
                countAvailable++;
            }
        });

        // Inject Multi-Warehouse inventory stats card values
        const mainStockCard = document.getElementById('total-main-stock');
        const showroomStockCard = document.getElementById('total-showroom-stock');
        const totalValueCard = document.getElementById('total-inventory-value');

        if (mainStockCard) mainStockCard.innerText = `${sumMainStock.toLocaleString()} وحدة`;
        if (showroomStockCard) showroomStockCard.innerText = `${sumShowroomStock.toLocaleString()} وحدة`;
        if (totalValueCard) totalValueCard.innerText = `${sumTotalValue.toLocaleString()} ج.م`;

        // Update Dashboard Home totals cards dynamically based on active products and sales
        const elTotalProducts = document.getElementById('stat-total-products');
        const elAvailableStock = document.getElementById('stat-available-stock');
        const elLowStock = document.getElementById('stat-low-stock');
        const elOutStock = document.getElementById('stat-out-stock');
        const elSalesToday = document.getElementById('stat-sales-today');
        const elSalesMonth = document.getElementById('stat-sales-month');
        const elTotalProfit = document.getElementById('stat-total-profit');

        if (elTotalProducts) elTotalProducts.innerText = productsArray.length.toLocaleString();
        if (elAvailableStock) elAvailableStock.innerText = countAvailable.toLocaleString();
        if (elLowStock) elLowStock.innerText = countLow.toLocaleString();
        if (elOutStock) elOutStock.innerText = countOut.toLocaleString();
        if (elSalesToday) elSalesToday.innerText = `${totalSalesToday.toLocaleString()} ج.م`;
        if (elSalesMonth) elSalesMonth.innerText = `${totalSalesMonth.toLocaleString()} ج.م`;
        if (elTotalProfit) elTotalProfit.innerText = `${totalProfit.toLocaleString()} ج.م`;

        // 1. Render Products Table with Pagination
        if (productsTableBody) {
            productsTableBody.innerHTML = '';
            
            const start = (productsCurrentPage - 1) * productsPageSize;
            const end = start + productsPageSize;
            const pagedProducts = productsArray.slice(start, end);

            pagedProducts.forEach(prod => {
                const tr = document.createElement('tr');
                let statusClass = 'available';
                let statusText = 'متوفر';
                const totalStockCombined = prod.mainStock + prod.showroomStock;
                
                if (totalStockCombined === 0) {
                    statusClass = 'out-stock';
                    statusText = 'غير متوفر';
                } else if (totalStockCombined <= 15) {
                    statusClass = 'low-stock';
                    statusText = 'منخفض';
                }
                
                tr.innerHTML = `
                    <td><img src="${prod.image || 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=600'}" style="width: 45px; height: 45px; border-radius: 8px; object-fit: cover; border: 1px solid rgba(255,255,255,0.1);"></td>
                    <td style="font-weight:600;">${prod.name}</td>
                    <td>${prod.id}<br><small>${prod.barcode}</small></td>
                    <td>${prod.category}</td>
                    <td>${prod.price} ج.م</td>
                    <td style="font-weight:bold;">
                        <span style="color: #3b82f6;">${prod.mainStock} (رئيسي)</span><br>
                        <span style="color: #10b981;">${prod.showroomStock} (معرض)</span>
                    </td>
                    <td><span class="status ${statusClass}">${statusText}</span></td>
                    <td>
                        <div class="actions">
                            ${canAdd ? `<button class="icon-btn edit" onclick="editProduct('${prod.id}')" title="تعديل"><i class="fas fa-edit"></i></button>` : ''}
                            <button class="icon-btn print" onclick="alert('طباعة باركود المنتج: ${prod.id}')" title="باركود"><i class="fas fa-barcode"></i></button>
                            ${canDelete ? `<button class="icon-btn delete" onclick="deleteProduct('${prod.id}')" title="حذف"><i class="fas fa-trash"></i></button>` : ''}
                        </div>
                    </td>
                `;
                productsTableBody.appendChild(tr);
            });

            // Update Products Pagination UI
            const pagInfo = document.getElementById('products-pagination-info');
            if (pagInfo) {
                pagInfo.innerText = `عرض ${productsArray.length === 0 ? 0 : start + 1} - ${Math.min(end, productsArray.length)} من إجمالي ${productsArray.length} أصناف`;
            }
            const btnPrev = document.getElementById('btn-products-prev');
            const btnNext = document.getElementById('btn-products-next');
            if (btnPrev) btnPrev.disabled = productsCurrentPage === 1;
            if (btnNext) btnNext.disabled = end >= productsArray.length;
        }

        // 2. Render Inventory Table with Pagination
        if (inventoryTableBody) {
            inventoryTableBody.innerHTML = '';
            
            const start = (inventoryCurrentPage - 1) * inventoryPageSize;
            const end = start + inventoryPageSize;
            const pagedInventory = productsArray.slice(start, end);

            pagedInventory.forEach(prod => {
                const tr = document.createElement('tr');
                const totalStockCombined = prod.mainStock + prod.showroomStock;
                tr.innerHTML = `
                    <td style="font-weight:600;">${prod.name}</td>
                    <td>
                        <span style="color:#3b82f6;">رئيسي: ${prod.mainStock} وحدة</span><br>
                        <span style="color:#10b981;">معرض: ${prod.showroomStock} وحدة</span>
                    </td>
                    <td style="color: var(--gold-primary); font-weight:bold;">${(totalStockCombined * prod.price).toLocaleString()} ج.م</td>
                    <td>${prod.lastUpdate}</td>
                    <td>
                        <button class="btn btn-sm btn-success" onclick="adjustStock('${prod.name}', 'add', ${prod.price}, this)" style="margin-left:5px;"><i class="fas fa-plus"></i> تعديل (+)</button>
                        <button class="btn btn-sm btn-danger" onclick="adjustStock('${prod.name}', 'deduct', ${prod.price}, this)"><i class="fas fa-minus"></i> تعديل (-)</button>
                    </td>
                `;
                inventoryTableBody.appendChild(tr);
            });

            // Update Inventory Pagination UI
            const pagInfo = document.getElementById('inventory-pagination-info');
            if (pagInfo) {
                pagInfo.innerText = `عرض ${productsArray.length === 0 ? 0 : start + 1} - ${Math.min(end, productsArray.length)} من إجمالي ${productsArray.length} أصناف`;
            }
            const btnPrev = document.getElementById('btn-inventory-prev');
            const btnNext = document.getElementById('btn-inventory-next');
            if (btnPrev) btnPrev.disabled = inventoryCurrentPage === 1;
            if (btnNext) btnNext.disabled = end >= productsArray.length;
        }

        // 3. Render POS Products Grid
        renderPOSGrid();
    };

    // Pagination helper calls
    window.changeProductsPage = (dir) => {
        const maxPage = Math.ceil(productsArray.length / productsPageSize);
        let targetPage = productsCurrentPage + dir;
        if (targetPage >= 1 && targetPage <= maxPage) {
            productsCurrentPage = targetPage;
            renderAllTables();
        }
    };

    window.changeInventoryPage = (dir) => {
        const maxPage = Math.ceil(productsArray.length / inventoryPageSize);
        let targetPage = inventoryCurrentPage + dir;
        if (targetPage >= 1 && targetPage <= maxPage) {
            inventoryCurrentPage = targetPage;
            renderAllTables();
        }
    };

    // Global action to add product to POS invoice (Showroom Stock)
    window.addToInvoice = (name, price) => {
        const prod = productsArray.find(p => p.name === name);
        if (!prod || prod.showroomStock <= 0) {
            alert('⚠️ هذا المنتج غير متوفر في المعرض حالياً!');
            return;
        }

        const existingItem = invoiceArray.find(i => i.name === name);
        if (existingItem) {
            if (existingItem.qty >= prod.showroomStock) {
                alert(`⚠️ لا يمكن تجاوز الكمية المتاحة في المعرض (${prod.showroomStock} وحدة)!`);
                return;
            }
            existingItem.qty += 1;
        } else {
            invoiceArray.push({ name: name, price: price, qty: 1 });
        }
        updateInvoiceUI();
    };

    // Override POS quantity check inside updateQty
    const originalUpdateQty = window.updateQty;
    window.updateQty = (index, newQty) => {
        if (newQty < 1) newQty = 1;
        const item = invoiceArray[index];
        if (item) {
            const product = productsArray.find(p => p.name === item.name);
            if (product && newQty > product.showroomStock) {
                alert(`⚠️ لا يمكن تحديد كمية أكبر من المتوفر في معرض العرض (${product.showroomStock} وحدة)!`);
                newQty = product.showroomStock;
            }
            invoiceArray[index].qty = parseInt(newQty);
            updateInvoiceUI();
        }
    };

    // Dynamic metrics tracker
    let totalSalesToday = 3450;
    let totalSalesMonth = 45200;
    let totalProfit = 18400;

    function updateSalesMetrics(saleAmount) {
        totalSalesToday += saleAmount;
        totalSalesMonth += saleAmount;
        totalProfit += (saleAmount * 0.4); // 40% margin

        const todayCard = document.querySelector('.stat-card[data-target="sales-section"] h2');
        if (todayCard) todayCard.innerText = `${totalSalesToday.toLocaleString()} ج.م`;

        const monthCard = document.querySelector('.stat-card[data-target="sold-section"] h2');
        if (monthCard) monthCard.innerText = `${totalSalesMonth.toLocaleString()} ج.م`;

        const profitCard = document.querySelector('.stat-card.profit h2');
        if (profitCard) profitCard.innerText = `${totalProfit.toLocaleString()} ج.م`;
    }

    let invoiceCounter = 4;
    function addRecentSale(invoiceNum, items, total) {
        const recentTbody = document.querySelector('#home-section .table-container table tbody');
        if (recentTbody) {
            const tr = document.createElement('tr');
            const itemNames = items.map(i => `${i.name} (x${i.qty})`).join('، ');
            const totalQty = items.reduce((acc, i) => acc + i.qty, 0);
            
            tr.innerHTML = `
                <td style="font-weight: 600; color: var(--gold-primary);">${invoiceNum}</td>
                <td>${itemNames}</td>
                <td>${totalQty}</td>
                <td style="font-weight: bold;">${total.toLocaleString()} ج.م</td>
                <td>الآن</td>
                <td><span class="status completed">مكتمل</span></td>
            `;
            recentTbody.insertBefore(tr, recentTbody.firstChild);
        }
    }

    // Modal System controls
    const modalOverlay = document.getElementById('dashboard-modal');
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');

    window.openModal = (title, htmlContent) => {
        modalTitle.innerText = title;
        modalBody.innerHTML = htmlContent;
        modalOverlay.classList.add('active');
        modalOverlay.scrollTop = 0; // Reset scroll position to top
        document.body.style.overflow = 'hidden'; // Stop background scrolling
    };

    window.closeModal = () => {
        modalOverlay.classList.remove('active');
        document.body.style.overflow = ''; // Restore background scrolling
    };

    // Close modal on click outside
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeModal();
        });
    }

    // Add Product Modal Workflow
    window.openAddProductModal = () => {
        const role = sessionStorage.getItem('user_role');
        const canAdd = role === 'manager' || localStorage.getItem('zain_perm_add-product') !== 'false';
        if (!canAdd) {
            alert('❌ عذراً، لا تمتلك صلاحية إضافة أصناف عطور جديدة. يرجى مراجعة المدير!');
            return;
        }
        const html = `
            <form id="add-product-form" onsubmit="handleAddProduct(event)">
                <div class="modal-form-group">
                    <label>اسم صنف العطر</label>
                    <input type="text" id="new-prod-name" required placeholder="مثال: عطر مسك الرمان">
                </div>
                <div class="modal-form-group">
                    <label>سعر البيع (ج.م)</label>
                    <input type="number" id="new-prod-price" min="1" required placeholder="مثال: 150">
                </div>
                <div class="modal-form-group">
                    <label>رابط صورة المنتج (Unsplash أو غيره)</label>
                    <input type="text" id="new-prod-image" placeholder="مثال: https://images.unsplash.com/... (اختياري)">
                </div>
                <div class="modal-form-group">
                    <label>التصنيف</label>
                    <select id="new-prod-cat" required>
                        <option value="عطور شرقية">عطور شرقية</option>
                        <option value="مسك">مسك</option>
                        <option value="عطور زيتية">عطور زيتية</option>
                        <option value="عطور طبيعية">عطور طبيعية</option>
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>الكمية بالمخزن الرئيسي</label>
                    <input type="number" id="new-prod-main-stock" min="0" required placeholder="الكمية في المخزن الرئيسي">
                </div>
                <div class="modal-form-group">
                    <label>الكمية بمعرض العرض (المحل)</label>
                    <input type="number" id="new-prod-showroom-stock" min="0" required placeholder="الكمية في المحل للبيع">
                </div>
                <div class="modal-form-group">
                    <label>الباركود / كود SKU</label>
                    <input type="text" id="new-prod-barcode" placeholder="مثال: 12345678">
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button>
                    <button type="submit" class="btn btn-primary">إضافة الصنف الجديد</button>
                </div>
            </form>
        `;
        openModal('إضافة صنف عطر جديد للنظام', html);
    };

    window.handleAddProduct = (e) => {
        e.preventDefault();
        const name = document.getElementById('new-prod-name').value.trim();
        const price = parseFloat(document.getElementById('new-prod-price').value);
        const image = document.getElementById('new-prod-image').value.trim() || 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?q=80&w=600';
        const category = document.getElementById('new-prod-cat').value;
        const mainStock = parseInt(document.getElementById('new-prod-main-stock').value) || 0;
        const showroomStock = parseInt(document.getElementById('new-prod-showroom-stock').value) || 0;
        let barcode = document.getElementById('new-prod-barcode').value.trim();

        if (!name || isNaN(price) || price <= 0) {
            alert('الرجاء إدخال بيانات صحيحة!');
            return;
        }

        const skuId = `SKU-${1000 + productsArray.length + 1}`;
        if (!barcode) barcode = Math.floor(100000000 + Math.random() * 900000000).toString();

        const newProd = {
            id: skuId,
            name: name,
            price: price,
            category: category,
            mainStock: mainStock,
            showroomStock: showroomStock,
            barcode: barcode,
            image: image,
            lastUpdate: getFormattedNow()
        };

        productsArray.push(newProd);
        renderAllTables();
        
        logHistory(name, 'op-add', `0 ➔ ${mainStock + showroomStock}`, `صنف جديد: رئيسي [${mainStock}] معرض [${showroomStock}]`);
        closeModal();
        alert(`✅ تم إضافة صنف العطر الجديد "${name}" بنجاح في جميع أقسام النظام!`);
    };

    // Manual Inventory Audit Workflow (تفعيل الجرد)
    window.openAuditModal = () => {
        let options = productsArray.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
        const html = `
            <form id="audit-form" onsubmit="handleAudit(event)">
                <div class="modal-form-group">
                    <label>اختر المنتج لعمل جرد له</label>
                    <select id="audit-prod-id" required onchange="updateAuditFields(this.value)">
                        ${options}
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>الموقع المراد جرده</label>
                    <select id="audit-warehouse" required onchange="updateAuditFields(document.getElementById('audit-prod-id').value)">
                        <option value="mainStock">المخزن الرئيسي</option>
                        <option value="showroomStock">معرض العرض (المحل)</option>
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>الكمية الفعلية التي وجدتها بالرف / المخزن</label>
                    <input type="number" id="audit-actual-qty" min="0" required placeholder="أدخل الكمية التي تم جردها فعلياً">
                </div>
                <div class="modal-form-group" style="background: rgba(212,175,55,0.05); padding:12px; border-radius:8px; border: 1px dashed var(--gold-primary);">
                    <p style="font-size:13px; color: var(--text-muted); margin:0;">
                        الكمية المسجلة بالسيستم: <span id="audit-registered-qty" style="color:var(--text-main); font-weight:bold;">0</span> وحدة
                    </p>
                    <p style="font-size:13px; color: var(--text-muted); margin-top:8px; margin-bottom:0;">
                        الفارق (عجز / زيادة): <span id="audit-diff-qty" style="color:var(--success); font-weight:bold;">0</span> وحدة
                    </p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button>
                    <button type="submit" class="btn btn-primary">اعتماد وتعديل الجرد</button>
                </div>
            </form>
        `;
        openModal('إجراء جرد مخزني يدوي للفرع', html);
        updateAuditFields(productsArray[0].id);

        const actualInput = document.getElementById('audit-actual-qty');
        if (actualInput) {
            actualInput.addEventListener('input', (e) => {
                const actual = parseInt(e.target.value) || 0;
                const reg = parseInt(document.getElementById('audit-registered-qty').innerText) || 0;
                const diff = actual - reg;
                const diffEl = document.getElementById('audit-diff-qty');
                diffEl.innerText = diff > 0 ? `+${diff}` : diff;
                if (diff < 0) {
                    diffEl.style.color = 'var(--danger)';
                } else if (diff > 0) {
                    diffEl.style.color = 'var(--success)';
                } else {
                    diffEl.style.color = 'var(--text-muted)';
                }
            });
        }
    };

    window.updateAuditFields = (prodId) => {
        const prod = productsArray.find(p => p.id === prodId);
        if (prod) {
            const loc = document.getElementById('audit-warehouse').value;
            const currentStock = prod[loc];
            document.getElementById('audit-registered-qty').innerText = currentStock;
            
            const actualInput = document.getElementById('audit-actual-qty');
            if (actualInput) actualInput.value = currentStock;
            
            const diffEl = document.getElementById('audit-diff-qty');
            if (diffEl) {
                diffEl.innerText = '0';
                diffEl.style.color = 'var(--text-muted)';
            }
        }
    };

    window.handleAudit = (e) => {
        e.preventDefault();
        const prodId = document.getElementById('audit-prod-id').value;
        const loc = document.getElementById('audit-warehouse').value;
        const actualQty = parseInt(document.getElementById('audit-actual-qty').value);
        const locName = loc === 'mainStock' ? 'المخزن الرئيسي' : 'معرض العرض';

        if (isNaN(actualQty) || actualQty < 0) {
            alert('الرجاء إدخال كمية جرد صحيحة!');
            return;
        }

        const prod = productsArray.find(p => p.id === prodId);
        if (!prod) return;

        const regQty = prod[loc];
        const diff = actualQty - regQty;

        prod[loc] = actualQty;
        prod.lastUpdate = getFormattedNow();
        renderAllTables();

        const diffText = diff > 0 ? `زيادة +${diff}` : (diff < 0 ? `عجز ${diff}` : 'مطابق للمخزون');
        logHistory(prod.name, 'op-audit', `${regQty} ➔ ${actualQty}`, `جرد [${locName}] يدوياً (${diffText})`);

        closeModal();
        alert(`✅ تم اعتماد جرد منتج "${prod.name}" بنجاح في [${locName}]!\nالكمية المسجلة أصبحت: ${actualQty} وحدة.`);
    };

    // Warehouse Transfer Workflow (تحويل بين المخازن / وارد للمعرض)
    window.openTransferModal = () => {
        let options = productsArray.map(p => `<option value="${p.id}">${p.name} (رئيسي: ${p.mainStock} | معرض: ${p.showroomStock})</option>`).join('');
        const html = `
            <form id="transfer-form" onsubmit="handleTransfer(event)">
                <div class="modal-form-group">
                    <label>اختر الصنف المراد تحويله</label>
                    <select id="transfer-prod-id" required>
                        ${options}
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>من مستودع (المصدر)</label>
                    <select id="transfer-from-loc" required>
                        <option value="المستودع الرئيسي">المستودع الرئيسي (يخصم منه)</option>
                        <option value="معرض العرض">معرض العرض</option>
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>إلى مستودع (الوجهة)</label>
                    <select id="transfer-to-loc" required>
                        <option value="معرض العرض (المحل)">معرض العرض / المحل (يضاف إليه - وارد المعرض)</option>
                        <option value="المستودع الرئيسي">المستودع الرئيسي</option>
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>الكمية المطلوب تحويلها</label>
                    <input type="number" id="transfer-qty" min="1" required placeholder="أدخل عدد الوحدات للتحويل">
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button>
                    <button type="submit" class="btn btn-primary">تأكيد التحويل المخزني</button>
                </div>
            </form>
        `;
        openModal('تحويل كميات عطور بين المخازن (وارد المعرض)', html);
    };

    window.handleTransfer = (e) => {
        e.preventDefault();
        const prodId = document.getElementById('transfer-prod-id').value;
        const fromLoc = document.getElementById('transfer-from-loc').value;
        const toLoc = document.getElementById('transfer-to-loc').value;
        const qty = parseInt(document.getElementById('transfer-qty').value);

        if (fromLoc === 'المستودع الرئيسي' && toLoc === 'المستودع الرئيسي') {
            alert('⚠️ لا يمكن التحويل لنفس المخزن! الرجاء اختيار مخزن وجهة مختلف.');
            return;
        }
        if (fromLoc === 'معرض العرض' && toLoc === 'معرض العرض (المحل)') {
            alert('⚠️ لا يمكن التحويل لنفس المخزن! الرجاء اختيار مخزن وجهة مختلف.');
            return;
        }

        const prod = productsArray.find(p => p.id === prodId);
        if (!prod) return;

        if (fromLoc === 'المستودع الرئيسي' && toLoc === 'معرض العرض (المحل)') {
            if (qty > prod.mainStock) {
                alert(`⚠️ الكمية المطلوبة للتحويل (${qty}) أكبر من المتوفر في المخزن الرئيسي (${prod.mainStock} وحدة)!`);
                return;
            }
            prod.mainStock -= qty;
            prod.showroomStock += qty;
            
            logHistory(prod.name, 'op-transfer', `تحويل ${qty}`, `وارد للمعرض (خصم من المخزن الرئيسي وإضافة للمعرض)`);
            alert(`✅ تم التحويل وتوريد البضاعة بنجاح!\nتم خصم ${qty} وحدة من [المخزن الرئيسي] وإضافتها إلى [معرض العرض] بنجاح.`);
        } 
        else if (fromLoc === 'معرض العرض' && toLoc === 'المستودع الرئيسي') {
            if (qty > prod.showroomStock) {
                alert(`⚠️ الكمية المطلوبة للتحويل (${qty}) أكبر من المتوفر في معرض العرض (${prod.showroomStock} وحدة)!`);
                return;
            }
            prod.showroomStock -= qty;
            prod.mainStock += qty;
            
            logHistory(prod.name, 'op-transfer', `تحويل ${qty}`, `إرجاع للمستودع الرئيسي من معرض العرض`);
            alert(`✅ تم التحويل بنجاح!\nتم إرجاع ${qty} وحدة من [معرض العرض] إلى [المخزن الرئيسي].`);
        } else {
            alert('⚠️ مسار تحويل غير مدعوم حالياً.');
            return;
        }

        prod.lastUpdate = getFormattedNow();
        renderAllTables();
        closeModal();
    };

    // Product Edit & Delete Workflows
    window.editProduct = (prodId) => {
        const role = sessionStorage.getItem('user_role');
        const canAdd = role === 'manager' || localStorage.getItem('zain_perm_add-product') !== 'false';
        if (!canAdd) {
            alert('❌ عذراً، لا تمتلك صلاحية تعديل أصناف العطور. يرجى مراجعة المدير!');
            return;
        }
        const prod = productsArray.find(p => p.id === prodId);
        if (!prod) return;

        const html = `
            <form id="edit-product-form" onsubmit="handleEditProduct(event, '${prodId}')">
                <div class="modal-form-group">
                    <label>اسم المنتج</label>
                    <input type="text" id="edit-prod-name" value="${prod.name}" required>
                </div>
                <div class="modal-form-group">
                    <label>سعر البيع (ج.م)</label>
                    <input type="number" id="edit-prod-price" value="${prod.price}" min="1" required>
                </div>
                <div class="modal-form-group">
                    <label>التصنيف</label>
                    <select id="edit-prod-cat" required>
                        <option value="عطور شرقية" ${prod.category === 'عطور شرقية' ? 'selected' : ''}>عطور شرقية</option>
                        <option value="مسك" ${prod.category === 'مسك' ? 'selected' : ''}>مسك</option>
                        <option value="عطور زيتية" ${prod.category === 'عطور زيتية' ? 'selected' : ''}>عطور زيتية</option>
                        <option value="عطور طبيعية" ${prod.category === 'عطور طبيعية' ? 'selected' : ''}>عطور طبيعية</option>
                    </select>
                </div>
                <div class="modal-form-group">
                    <label>الكمية في المخزن الرئيسي</label>
                    <input type="number" id="edit-prod-main-stock" value="${prod.mainStock}" min="0" required>
                </div>
                <div class="modal-form-group">
                    <label>الكمية في معرض العرض</label>
                    <input type="number" id="edit-prod-showroom-stock" value="${prod.showroomStock}" min="0" required>
                </div>
                <div class="modal-form-group">
                    <label>الباركود / كود SKU</label>
                    <input type="text" id="edit-prod-barcode" value="${prod.barcode}">
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button>
                    <button type="submit" class="btn btn-primary">حفظ التغييرات</button>
                </div>
            </form>
        `;
        openModal('تعديل بيانات صنف عطر بالسيستم', html);
    };

    window.handleEditProduct = (e, prodId) => {
        e.preventDefault();
        const prod = productsArray.find(p => p.id === prodId);
        if (!prod) return;

        const name = document.getElementById('edit-prod-name').value.trim();
        const price = parseFloat(document.getElementById('edit-prod-price').value);
        const category = document.getElementById('edit-prod-cat').value;
        const mainStock = parseInt(document.getElementById('edit-prod-main-stock').value) || 0;
        const showroomStock = parseInt(document.getElementById('edit-prod-showroom-stock').value) || 0;
        const barcode = document.getElementById('edit-prod-barcode').value.trim();

        const oldMain = prod.mainStock;
        const oldShowroom = prod.showroomStock;
        
        prod.name = name;
        prod.price = price;
        prod.category = category;
        prod.mainStock = mainStock;
        prod.showroomStock = showroomStock;
        prod.barcode = barcode;
        prod.lastUpdate = getFormattedNow();

        renderAllTables();
        logHistory(name, 'op-edit', `رئيسي: ${oldMain}➔${mainStock} | معرض: ${oldShowroom}➔${showroomStock}`, 'تعديل كامل لبيانات الصنف والمخزون يدوياً');
        closeModal();
    };

    window.deleteProduct = (prodId) => {
        const role = sessionStorage.getItem('user_role');
        const canDelete = role === 'manager' || localStorage.getItem('zain_perm_delete-product') !== 'false';
        if (!canDelete) {
            alert('❌ عذراً، لا تمتلك صلاحية حذف أصناف العطور. يرجى مراجعة المدير!');
            return;
        }
        const prod = productsArray.find(p => p.id === prodId);
        if (!prod) return;

        if (confirm(`هل أنت متأكد من رغبتك في حذف الصنف "${prod.name}" من النظام بالكامل؟`)) {
            productsArray = productsArray.filter(p => p.id !== prodId);
            renderAllTables();
            logHistory(prod.name, 'op-edit', `حذف الصنف`, 'حذف الصنف وإزالته نهائياً من نظام المبيعات والمخازن');
        }
    };

    // Role-based authorization & dynamic dashboard permission managers
    window.applyPermissionsToUI = () => {
        const role = sessionStorage.getItem('user_role') || 'employee';
        const topbarUserEl = document.querySelector('.user-profile span');
        const overlay = document.getElementById('login-overlay');

        if (role === 'delivery') {
            // ===== DELIVERY MAN ROLE =====
            const dName = sessionStorage.getItem('delivery_man_name') || 'مندوب توصيل';
            if (topbarUserEl) topbarUserEl.innerText = `🚚 ${dName}`;

            // Hide all nav items except home and online-orders
            document.querySelectorAll('.nav-item').forEach(item => {
                const target = item.getAttribute('data-target');
                if (target === 'home-section' || target === 'online-orders-section') {
                    item.style.display = 'flex';
                } else if (item.getAttribute('onclick') && item.getAttribute('onclick').includes('handleLogout')) {
                    item.style.display = 'flex';
                } else {
                    item.style.display = 'none';
                }
            });

            // Hide manager-only buttons
            const btnClear = document.getElementById('btn-clear-all-orders');
            if (btnClear) btnClear.style.display = 'none';
            const btnAddMain = document.getElementById('btn-add-product-main');
            if (btnAddMain) btnAddMain.style.display = 'none';

            // Reload orders filtered to this delivery man
            loadOnlineOrders();
            return;
        }

        if (role === 'manager') {
            // Logged in as Manager - Full access
            if (topbarUserEl) topbarUserEl.innerText = 'المدير';
            
            // Show Manager permissions settings tab
            const navPerm = document.getElementById('nav-permissions');
            if (navPerm) navPerm.style.display = 'flex';

            // Show Manager Reports tab
            const navReports = document.getElementById('nav-reports');
            if (navReports) navReports.style.display = 'flex';

            // Show Manager-only clear orders button
            const btnClear = document.getElementById('btn-clear-all-orders');
            if (btnClear) btnClear.style.display = 'inline-flex';

            // Show Add Product button
            const btnAddMain = document.getElementById('btn-add-product-main');
            if (btnAddMain) btnAddMain.style.display = 'inline-flex';
            
            // Show all navigation items
            document.querySelectorAll('.nav-item').forEach(item => {
                item.style.display = 'flex';
            });

            // Show all stat cards and charts
            document.querySelectorAll('.stat-card').forEach(card => card.style.display = 'flex');
            document.querySelectorAll('.chart-container').forEach(c => c.style.display = 'block');

            // Sync checkboxes in permissions panel with localStorage values
            const perms = ['pos', 'products', 'inventory', 'history', 'sold', 'online-orders', 'add-product', 'delete-product'];
            perms.forEach(p => {
                const isAllowed = localStorage.getItem(`zain_perm_${p}`) !== 'false';
                const checkbox = document.getElementById(`perm-${p}`);
                if (checkbox) checkbox.checked = isAllowed;
            });

            // Load EmailJS settings in the inputs dynamically
            const inputPubKey = document.getElementById('emailjs-public-key');
            const inputSerId = document.getElementById('emailjs-service-id');
            const inputTempId = document.getElementById('emailjs-template-id');

            if (inputPubKey) inputPubKey.value = localStorage.getItem('emailjs_public_key') || '';
            if (inputSerId) inputSerId.value = localStorage.getItem('emailjs_service_id') || '';
            if (inputTempId) inputTempId.value = localStorage.getItem('emailjs_template_id') || '';
        } else {
            // Logged in as Zain (Employee)
            const employeeName = 'زين (موظف)';
            if (topbarUserEl) {
                // Keep the dynamic employee name in the topbar but with a logout action
                topbarUserEl.innerText = employeeName;
            }

            // Hide Manager permissions settings tab completely
            const navPerm = document.getElementById('nav-permissions');
            if (navPerm) navPerm.style.display = 'none';

            // Hide Manager Reports tab completely
            const navReports = document.getElementById('nav-reports');
            if (navReports) navReports.style.display = 'none';

            // Hide Manager-only clear orders button
            const btnClear = document.getElementById('btn-clear-all-orders');
            if (btnClear) btnClear.style.display = 'none';

            // Check Zain's specific permissions defined by the Manager
            const permPOS = localStorage.getItem('zain_perm_pos') !== 'false';
            const permProducts = localStorage.getItem('zain_perm_products') !== 'false';
            const permInventory = localStorage.getItem('zain_perm_inventory') !== 'false';
            const permHistory = localStorage.getItem('zain_perm_history') !== 'false';
            const permSold = localStorage.getItem('zain_perm_sold') !== 'false';
            const permOnlineOrders = localStorage.getItem('zain_perm_online-orders') !== 'false';
            const permAddProduct = localStorage.getItem('zain_perm_add-product') !== 'false';
            const permDeleteProduct = localStorage.getItem('zain_perm_delete-product') !== 'false';

            // Show or hide Add Product button for the employee based on the manager's grant
            const btnAddMain = document.getElementById('btn-add-product-main');
            if (btnAddMain) btnAddMain.style.display = permAddProduct ? 'inline-flex' : 'none';

            // 1. Handle Navigation Menu Visibility
            const navPOS = document.querySelector('.nav-item[data-target="sales-section"]');
            const navProducts = document.querySelector('.nav-item[data-target="products-section"]');
            const navInventory = document.querySelector('.nav-item[data-target="inventory-section"]');
            const navHistory = document.querySelector('.nav-item[data-target="history-section"]');
            const navSold = document.querySelector('.nav-item[data-target="sold-section"]');
            const navOnlineOrders = document.getElementById('nav-online-orders');

            if (navPOS) navPOS.style.display = permPOS ? 'flex' : 'none';
            if (navProducts) navProducts.style.display = permProducts ? 'flex' : 'none';
            if (navInventory) navInventory.style.display = permInventory ? 'flex' : 'none';
            if (navHistory) navHistory.style.display = permHistory ? 'flex' : 'none';
            if (navSold) navSold.style.display = permSold ? 'flex' : 'none';
            if (navOnlineOrders) navOnlineOrders.style.display = permOnlineOrders ? 'flex' : 'none';

            // Always show manager-only items so manager actions remain available
            const navDeliveryMen = document.getElementById('nav-delivery-men');
            if (navDeliveryMen) navDeliveryMen.style.display = 'flex';
            const navDeliverySettings = document.querySelector('.nav-item[data-target="delivery-settings-section"]');
            if (navDeliverySettings) navDeliverySettings.style.display = 'flex';

            // 2. Handle Dashboard Stat Cards Visibility
            const cardPOS = document.querySelector('.stat-card[data-target="sales-section"]');
            const cardProducts = document.querySelector('.stat-card[data-target="products-section"]');
            const cardsInventory = document.querySelectorAll('.stat-card[data-target="inventory-section"]');
            const cardsSold = document.querySelectorAll('.stat-card[data-target="sold-section"]');

            if (cardPOS) cardPOS.style.display = permPOS ? 'flex' : 'none';
            if (cardProducts) cardProducts.style.display = permProducts ? 'flex' : 'none';
            cardsInventory.forEach(c => c.style.display = permInventory ? 'flex' : 'none');
            cardsSold.forEach(c => c.style.display = permSold ? 'flex' : 'none');

            // 3. Handle Charts Visibility
            const charts = document.querySelectorAll('.chart-container');
            charts.forEach(c => {
                c.style.display = permSold ? 'block' : 'none';
            });

            // If Zain is currently viewing a section that the manager has just disabled, redirect them to Home
            const activeItem = document.querySelector('.nav-item.active');
            if (activeItem && activeItem.style.display === 'none') {
                const homeNav = document.querySelector('.nav-item[data-target="home-section"]');
                if (homeNav) homeNav.click();
            }
        }
    };

    window.toggleZainPermission = (perm) => {
        const checkbox = document.getElementById(`perm-${perm}`);
        if (checkbox) {
            localStorage.setItem(`zain_perm_${perm}`, checkbox.checked ? 'true' : 'false');
        }
    };

    window.handleLogin = async (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim();
        const password = document.getElementById('login-password').value.trim();

        if (username === 'المدير' && password === '112233') {
            sessionStorage.setItem('zain_logged_in', 'true');
            sessionStorage.setItem('user_role', 'manager');
            sessionStorage.removeItem('delivery_man_id');
            sessionStorage.removeItem('delivery_man_name');
            const overlay = document.getElementById('login-overlay');
            if (overlay) overlay.classList.add('hidden');
            applyPermissionsToUI();
            alert('🔓 تم التحقق بنجاح! مرحباً بك يا مدير في لوحة تحكم عطور زين.');
            return;
        }

        if (username === 'زين' && password === '11223344') {
            sessionStorage.setItem('zain_logged_in', 'true');
            sessionStorage.setItem('user_role', 'employee');
            sessionStorage.removeItem('delivery_man_id');
            sessionStorage.removeItem('delivery_man_name');
            const overlay = document.getElementById('login-overlay');
            if (overlay) overlay.classList.add('hidden');
            applyPermissionsToUI();
            alert('🔓 تم التحقق بنجاح! مرحباً بك يا زين في نظام مبيعات المحل.');
            return;
        }

        // For delivery men, try to fetch remote list first (Firebase) then fallback to localStorage
        let deliveryMen = [];
        if (typeof window.getDeliveryMen === 'function') {
            try {
                deliveryMen = await window.getDeliveryMen();
            } catch (err) {
                console.warn('Remote delivery men fetch failed, falling back to local:', err);
                deliveryMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
            }
        } else {
            deliveryMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        }

        const deliveryMan = deliveryMen.find(d => d.username === username && d.password === password);
        if (deliveryMan) {
            sessionStorage.setItem('zain_logged_in', 'true');
            sessionStorage.setItem('user_role', 'delivery');
            sessionStorage.setItem('delivery_man_id', deliveryMan.id);
            sessionStorage.setItem('delivery_man_name', deliveryMan.name);
            const overlay = document.getElementById('login-overlay');
            if (overlay) overlay.classList.add('hidden');
            applyPermissionsToUI();
            alert(`🚚 مرحباً يا كابتن ${deliveryMan.name}! تم تسجيل دخولك بنجاح.`);
            return;
        }

        alert('❌ كلمة المرور أو اسم المستخدم غير صحيح! يرجى المحاولة مرة أخرى.');
    };

    window.handleLogout = () => {
        if (confirm('هل أنت متأكد من رغبتك في تسجيل الخروج وقفل لوحة التحكم؟')) {
            sessionStorage.removeItem('zain_logged_in');
            sessionStorage.removeItem('user_role');
            window.location.reload();
        }
    };

    // --- Dynamic Online Orders Management System ---
    window.loadOnlineOrders = () => {
        const role = sessionStorage.getItem('user_role');
        const deliveryManId = sessionStorage.getItem('delivery_man_id');
        const deliveryMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');

        let orders = [];
        if (typeof window.getSyncedOnlineOrders === 'function') {
            orders = window.getSyncedOnlineOrders();
        } else {
            orders = JSON.parse(localStorage.getItem('zain_online_orders') || '[]');
        }

        if ((!orders || orders.length === 0) && !(window.firebaseSync && window.firebaseSync.remoteReady)) {
            orders = [
                {
                    id: 'ZAIN-ORD-1001',
                    customer: {
                        name: 'أحمد علي منصور',
                        phone: '01012345678',
                        email: 'ahmed.mansour@gmail.com',
                        address: 'القاهرة، مصر الجديدة، شارع النزهة، عمارة 12',
                        location: 'https://maps.google.com/?q=30.0594885,31.223403'
                    },
                    items: [
                        { id: 'SKU-1001', name: 'عطر العود الملكي', price: 120, qty: 2 }
                    ],
                    total: 240,
                    date: getFormattedNow(),
                    status: 'pending',
                    deliveryManId: '',
                    deliveryManName: 'غير مسند'
                },
                {
                    id: 'ZAIN-ORD-1002',
                    customer: {
                        name: 'سارة عبد الرحمن',
                        phone: '01298765432',
                        email: 'sara.abdo@yahoo.com',
                        address: 'الإسكندرية، سموحة، خلف ناد سموحة، برج الصفوة',
                        location: 'https://maps.google.com/?q=31.2000924,29.918739'
                    },
                    items: [
                        { id: 'SKU-1002', name: 'مسك الغزال', price: 80, qty: 1 },
                        { id: 'SKU-1003', name: 'عنبر أصيل', price: 50, qty: 3 }
                    ],
                    total: 230,
                    date: getFormattedNow(),
                    status: 'pending',
                    deliveryManId: '',
                    deliveryManName: 'غير مسند'
                }
            ];
            localStorage.setItem('zain_online_orders', JSON.stringify(orders));
        }

        // If delivery man: show only their orders
        let displayOrders = orders;
        if (role === 'delivery' && deliveryManId) {
            displayOrders = orders.filter(o => o.deliveryManId === deliveryManId);
        }

        const tbody = document.getElementById('online-orders-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';

        let pendingCount = 0;

        displayOrders.forEach(order => {
            if (order.status === 'pending') pendingCount++;

            const tr = document.createElement('tr');
            
            let clientDetails = '';
            if (role === 'delivery') {
                clientDetails = `
                    <div class="order-client-card">
                        <strong style="color:var(--text-muted); font-size:12px;"><i class="fas fa-lock" style="margin-left:4px;"></i> اسم العميل محجوب</strong>
                        <span style="color:var(--text-muted); font-size:12px;"><i class="fas fa-lock" style="margin-left:4px;"></i> الهاتف محجوب</span>
                    </div>
                `;
            } else {
                clientDetails = `
                    <div class="order-client-card">
                        <strong>${order.customer.name}</strong>
                        <span><i class="fas fa-phone" style="font-size:10px; margin-left:4px;"></i> ${order.customer.phone}</span>
                    </div>
                `;
            }

            const addressDetails = `
                <div class="order-address-card">
                    <span>${order.customer.address}</span>
                    ${order.customer.location ? `<a href="${order.customer.location}" target="_blank"><i class="fas fa-map-marker-alt" style="margin-left:4px;"></i>عرض اللوكيشن GPS</a>` : '<span style="color:var(--danger); font-size:11px;">⚠️ لا يوجد لوكيشن</span>'}
                </div>
            `;

            const itemsDetails = `
                <div class="order-items-card">
                    ${order.items.map(item => `
                        <div class="item-row">
                            <span style="font-weight:600;">${item.name}</span>
                            <small>${item.qty} × ${item.price} ج.م</small>
                        </div>
                    `).join('')}
                </div>
            `;

            // Delivery man cell: show current + reassign dropdown (manager only)
            let deliveryManCell = '';
            if (role === 'manager' && deliveryMen.length > 0) {
                const options = `<option value="">— اختر مندوب —</option>` +
                    deliveryMen.map(d => `<option value="${d.id}" ${order.deliveryManId === d.id ? 'selected' : ''}>${d.name}</option>`).join('');
                deliveryManCell = `
                    <div>
                        <small style="color:${order.deliveryManId ? '#10b981' : 'var(--text-muted)'}; font-weight:700; display:block; margin-bottom:5px;">
                            🚚 ${order.deliveryManName || 'غير مسند'}
                        </small>
                        <select onchange="reassignDeliveryMan('${order.id}', this.value)" style="width:100%; background:rgba(15,23,42,0.8); border:1px solid rgba(212,175,55,0.3); color:#fff; padding:5px 8px; border-radius:6px; font-family:'Cairo',sans-serif; font-size:12px; outline:none; cursor:pointer;">
                            ${options}
                        </select>
                    </div>`;
            } else {
                deliveryManCell = `<span style="color:${order.deliveryManId ? '#10b981' : 'var(--text-muted)'}; font-weight:700; font-size:13px;">🚚 ${order.deliveryManName || 'غير مسند'}</span>`;
            }

            let statusBadge = '';
            if (order.status === 'pending') {
                statusBadge = '<span class="status low-stock"><i class="fas fa-clock" style="margin-left:4px;"></i>قيد الانتظار</span>';
            } else if (order.status === 'delivered') {
                statusBadge = '<span class="status available"><i class="fas fa-check-circle" style="margin-left:4px;"></i>تم التوصيل</span>';
            } else if (order.status === 'not_received') {
                statusBadge = '<span class="status out-stock" style="background: rgba(239,68,68,0.1); color:#ef4444; border:1px solid rgba(239,68,68,0.2);"><i class="fas fa-times-circle" style="margin-left:4px;"></i>لم يستلم</span>';
            } else if (order.status === 'cancelled') {
                statusBadge = '<span class="status out-stock"><i class="fas fa-ban" style="margin-left:4px;"></i>ملغي</span>';
            }

            const pdfBtn = `<button onclick="downloadInvoicePDF('${order.id}')" style="width:100%; margin-top:6px; padding:6px 10px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); border-radius:6px; color:#ef4444; cursor:pointer; font-family:inherit; font-size:12px; font-weight:700; display:flex; align-items:center; justify-content:center; gap:5px;"><i class="fas fa-file-pdf"></i> تنزيل PDF</button>`;

            let actionButtons = '';
            if (order.status === 'pending') {
                // Delivery man can only mark delivered / not received
                const confirmBtn = `<button class="btn-confirm" onclick="updateOrderStatus('${order.id}', 'delivered')"><i class="fas fa-check"></i> تأكيد التوصيل</button>`;
                const notReceivedBtn = `<button class="btn-delay" onclick="updateOrderStatus('${order.id}', 'not_received')"><i class="fas fa-user-times"></i> لم يستلم</button>`;
                const cancelBtn = role !== 'delivery' ? `<button class="btn-cancel" onclick="updateOrderStatus('${order.id}', 'cancelled')"><i class="fas fa-trash-alt"></i> إلغاء</button>` : '';
                actionButtons = `<div class="order-action-group">${confirmBtn}${notReceivedBtn}${cancelBtn}</div>${pdfBtn}`;
            } else {
                actionButtons = `<div><span style="color:var(--text-muted); font-size:12px; font-weight:600;"><i class="fas fa-lock" style="margin-left:4px;"></i>مغلق</span>${pdfBtn}</div>`;
            }

            tr.innerHTML = `
                <td style="font-weight:bold; color:var(--gold-primary);">${order.id}</td>
                <td>${clientDetails}</td>
                <td>${addressDetails}</td>
                <td>${itemsDetails}</td>
                <td style="font-weight:bold; color:#10b981;">${order.total} ج.م</td>
                <td>${order.date}</td>
                <td>${deliveryManCell}</td>
                <td>${statusBadge}</td>
                <td>${actionButtons}</td>
            `;
            tbody.appendChild(tr);
        });

        // Update delivery men stats
        updateDeliveryMenStats(orders);

        const badge = document.getElementById('online-orders-badge');
        if (badge) {
            if (pendingCount > 0) {
                badge.innerText = pendingCount;
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }
        const bellBadge = document.getElementById('notifications-bell-badge');
        if (bellBadge) {
            if (pendingCount > 0) {
                bellBadge.innerText = pendingCount;
                bellBadge.style.display = 'inline-block';
            } else {
                bellBadge.style.display = 'none';
            }
        }
    };

    // Reassign delivery man from manager dropdown
    window.reassignDeliveryMan = (orderId, newDeliveryManId) => {
        const orders = typeof window.getSyncedOnlineOrders === 'function'
            ? window.getSyncedOnlineOrders()
            : JSON.parse(localStorage.getItem('zain_online_orders') || '[]');
        const order = orders.find(o => o.id === orderId);
        if (!order) return;
        if (!newDeliveryManId) {
            order.deliveryManId = '';
            order.deliveryManName = 'غير مسند';
        } else {
            const dMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
            const man = dMen.find(d => d.id === newDeliveryManId);
            if (man) {
                order.deliveryManId = man.id;
                order.deliveryManName = man.name;
            }
        }

        const updateLocal = () => {
            localStorage.setItem('zain_online_orders', JSON.stringify(orders));
            loadOnlineOrders();
        };

        if (typeof window.updateOnlineOrder === 'function') {
            window.updateOnlineOrder(orderId, {
                deliveryManId: order.deliveryManId,
                deliveryManName: order.deliveryManName
            }).then(loadOnlineOrders).catch((error) => {
                console.warn('Firebase update failed, falling back to local storage:', error);
                updateLocal();
            });
        } else {
            updateLocal();
        }
    };

    window.updateOrderStatus = (orderId, newStatus) => {
        let orders = JSON.parse(localStorage.getItem('zain_online_orders')) || [];
        const order = orders.find(o => o.id === orderId);
        if (!order) return;

        const persistOrder = () => {
            if (typeof window.saveOrderToFirebase === 'function') {
                return window.saveOrderToFirebase(order).catch((error) => {
                    console.warn('Firebase save failed, falling back to local storage:', error);
                    localStorage.setItem('zain_online_orders', JSON.stringify(orders));
                });
            }
            localStorage.setItem('zain_online_orders', JSON.stringify(orders));
            return Promise.resolve();
        };

        const refreshUI = () => {
            renderAllTables();
            loadOnlineOrders();
        };

        if (newStatus === 'delivered') {
            if (confirm(`هل أنت متأكد من تأكيد توصيل الطلب رقم ${orderId} وتنزيل كميات الأصناف من معرض العرض؟`)) {
                let canProcess = true;
                order.items.forEach(item => {
                    const prod = productsArray.find(p => p.id === item.id);
                    if (!prod || prod.showroomStock < item.qty) {
                        canProcess = false;
                        alert(`⚠️ عجز مخزني! الصنف "${item.name}" ليس لديه كمية كافية بالمعرض لتلبية الطلب. المتوفر: ${prod ? prod.showroomStock : 0}، المطلوب: ${item.qty}`);
                    }
                });

                if (!canProcess) return;

                order.items.forEach(item => {
                    const prod = productsArray.find(p => p.id === item.id);
                    if (prod) {
                        const oldQty = prod.showroomStock;
                        prod.showroomStock -= item.qty;
                        prod.lastUpdate = getFormattedNow();
                        logHistory(prod.name, 'op-edit', `${oldQty} ➔ ${prod.showroomStock}`, `مبيعات أونلاين (تأكيد تسليم الطلب ${orderId})`);
                    }
                });

                order.status = 'delivered';
                persistOrder().then(() => {
                    refreshUI();

                    const itemsListText = order.items.map(i => `${i.name} × ${i.qty} = ${i.price * i.qty} ج.م`).join('\n');
                    sendInvoiceEmailToOwner({
                        invoiceNum:    order.id,
                        customerName:  order.customer.name,
                        customerPhone: order.customer.phone,
                        itemsList:     itemsListText,
                        subtotal:      order.total,
                        discount:      0,
                        total:         order.total,
                        paymentMethod: 'طلب أونلاين',
                        orderType:     'طلب إلكتروني (أونلاين)',
                        orderDate:     order.date || getFormattedNow()
                    });

                    alert(`✅ تم تأكيد توصيل الطلب ${orderId} وتحديث مخزون المعرض بنجاح!`);
                });
            }
        } else if (newStatus === 'not_received') {
            if (confirm(`هل تريد تسجيل حالة الطلب رقم ${orderId} كـ "عدم استلام من العميل"؟`)) {
                order.status = 'not_received';
                persistOrder().then(() => {
                    refreshUI();
                    alert(`ℹ️ تم تسجيل حالة الطلب ${orderId} كـ (عدم استلام).`);
                });
            }
        } else if (newStatus === 'cancelled') {
            if (confirm(`هل أنت متأكد من إلغاء الطلب رقم ${orderId} بالكامل؟`)) {
                order.status = 'cancelled';
                persistOrder().then(() => {
                    refreshUI();
                    alert(`❌ تم إلغاء الطلب ${orderId} بنجاح.`);
                });
            }
        }
    };

    // Save email config settings to localStorage for live sync
    window.saveEmailSettings = () => {
        const pubKey = document.getElementById('emailjs-public-key').value.trim();
        const serId = document.getElementById('emailjs-service-id').value.trim();
        const tempId = document.getElementById('emailjs-template-id').value.trim();

        if (!pubKey || !serId || !tempId) {
            alert('⚠️ الرجاء إدخال جميع مفاتيح الإعدادات لربط البريد الإلكتروني بنجاح!');
            return;
        }

        localStorage.setItem('emailjs_public_key', pubKey);
        localStorage.setItem('emailjs_service_id', serId);
        localStorage.setItem('emailjs_template_id', tempId);

        alert('✅ تم حفظ وتنشيط ربط البريد الإلكتروني بنجاح! سيتم إرسال الفواتير تلقائياً للعملاء فور إتمام الطلب.');
    };

    window.clearEmailSettings = () => {
        if (confirm('هل أنت متأكد من رغبتك في حذف إعدادات ربط البريد الإلكتروني؟')) {
            localStorage.removeItem('emailjs_public_key');
            localStorage.removeItem('emailjs_service_id');
            localStorage.removeItem('emailjs_template_id');

            const pubInput = document.getElementById('emailjs-public-key');
            const serInput = document.getElementById('emailjs-service-id');
            const tempInput = document.getElementById('emailjs-template-id');

            if (pubInput) pubInput.value = '';
            if (serInput) serInput.value = '';
            if (tempInput) tempInput.value = '';

            alert('🧹 تم مسح إعدادات ربط البريد بنجاح.');
        }
    };

    // Clear all online orders (Manager Only)
    window.clearAllOnlineOrders = () => {
        const role = sessionStorage.getItem('user_role');
        if (role !== 'manager') {
            alert('❌ عذراً، لا تمتلك الصلاحية لمسح الطلبات. هذه الصلاحية للمدير فقط!');
            return;
        }
        if (confirm('⚠️ تحذير هام: هل أنت متأكد من رغبتك في حذف جميع الطلبات الإلكترونية (أونلاين) نهائياً من النظام؟ لا يمكن التراجع عن هذا الإجراء!')) {
            if (typeof window.deleteAllOnlineOrders === 'function') {
                window.deleteAllOnlineOrders().then(() => {
                    loadOnlineOrders();
                    alert('🗑️ تم مسح جميع الطلبات الإلكترونية بنجاح.');
                }).catch((error) => {
                    console.warn('Firebase delete failed, falling back to local storage:', error);
                    localStorage.removeItem('zain_online_orders');
                    loadOnlineOrders();
                    alert('🗑️ تم مسح جميع الطلبات الإلكترونية بنجاح.');
                });
            } else {
                localStorage.removeItem('zain_online_orders');
                loadOnlineOrders();
                alert('🗑️ تم مسح جميع الطلبات الإلكترونية بنجاح.');
            }
        }
    };

    // Hook up topbar bell click event to navigate directly to the online orders tab
    const bellBtn = document.getElementById('notifications-bell-btn');
    if (bellBtn) {
        bellBtn.addEventListener('click', () => {
            const navItem = document.getElementById('nav-online-orders');
            if (navItem) {
                navItem.click(); // Programmatically click the sidebar navigation tab
            }
        });
    }

    // Check login state and apply role permissions on document load
    const isLogged = sessionStorage.getItem('zain_logged_in');
    const userRole = sessionStorage.getItem('user_role');
    const overlay = document.getElementById('login-overlay');
    if (isLogged === 'true' && userRole) {
        if (overlay) overlay.classList.add('hidden');
        applyPermissionsToUI();
    } else {
        sessionStorage.removeItem('zain_logged_in');
        sessionStorage.removeItem('user_role');
        if (overlay) overlay.classList.remove('hidden');
    }

    // Initialize Firebase sync and render all tables on initial load
    if (typeof window.initFirebaseSync === 'function') {
        initFirebaseSync();
        if (typeof window.subscribeToFirebaseOrders === 'function') {
            subscribeToFirebaseOrders(() => {
                if (typeof loadOnlineOrders === 'function') loadOnlineOrders();
            });
        }
    }

    renderAllTables();
    loadOnlineOrders();
    
    // Auto-refresh orders every 10 seconds silently
    setInterval(loadOnlineOrders, 10000);

    // --- Manager Exclusive Sales and Performance Report Generator ---
    window.generateSalesReport = () => {
        const role = sessionStorage.getItem('user_role');
        if (role !== 'manager') {
            alert('❌ عذراً، لا يمكنك عرض التقارير. هذه الصلاحية للمدير فقط!');
            return;
        }

        // 1. Retrieve all synced tables from localStorage
        const products = JSON.parse(localStorage.getItem('zain_products')) || [];
        let posSales = JSON.parse(localStorage.getItem('zain_pos_sales'));
        const onlineOrders = JSON.parse(localStorage.getItem('zain_online_orders')) || [];

        // 2. Pre-populate POS sales if completely empty, so the Manager gets realistic data
        if (!posSales || posSales.length === 0) {
            posSales = [
                { productId: 'SKU-1001', productName: 'عطر العود الملكي', qty: 45, price: 120, date: '2026-05-19', invoiceNum: 'INV-001' },
                { productId: 'SKU-1002', productName: 'مسك الغزال', qty: 12, price: 80, date: '2026-05-18', invoiceNum: 'INV-002' },
                { productId: 'SKU-1003', productName: 'عنبر أصيل', qty: 28, price: 50, date: '2026-05-19', invoiceNum: 'INV-003' },
                { productId: 'SKU-1004', productName: 'ورد طائفي', qty: 18, price: 90, date: '2026-05-17', invoiceNum: 'INV-004' }
            ];
            localStorage.setItem('zain_pos_sales', JSON.stringify(posSales));
        }

        const tbody = document.getElementById('reports-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';

        let totalPOSQty = 0;
        let totalOnlineQty = 0;
        let totalRevenue = 0;

        // 3. Process every single product dynamically
        products.forEach(prod => {
            // A. Calculate POS units sold
            const productPOSSales = posSales.filter(sale => sale.productId === prod.id || sale.productName === prod.name);
            const posQtySold = productPOSSales.reduce((acc, sale) => acc + sale.qty, 0);

            // B. Calculate Website units sold (Delivered orders only)
            let onlineQtySold = 0;
            onlineOrders.forEach(order => {
                if (order.status === 'delivered') {
                    const orderItem = order.items.find(item => item.id === prod.id || item.name === prod.name);
                    if (orderItem) {
                        onlineQtySold += orderItem.qty;
                    }
                }
            });

            const totalItemSold = posQtySold + onlineQtySold;
            const itemRevenue = totalItemSold * prod.price;

            totalPOSQty += posQtySold;
            totalOnlineQty += onlineQtySold;
            totalRevenue += itemRevenue;

            // C. Build and append the table row
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:600; color:#fff;">${prod.name}</td>
                <td style="font-family:monospace; color:var(--text-muted);">${prod.id}</td>
                <td style="font-weight:600; color:var(--gold-primary);">${prod.price} ج.م</td>
                <td style="color:#10b981; font-weight:bold;"><i class="fas fa-shopping-basket"></i> ${posQtySold} وحدة</td>
                <td style="color:#3b82f6; font-weight:bold;"><i class="fas fa-globe"></i> ${onlineQtySold} وحدة</td>
                <td style="font-weight:bold; color:#fff;">${totalItemSold} وحدة</td>
                <td style="font-weight:bold; color:var(--gold-primary);">${itemRevenue.toLocaleString()} ج.م</td>
                <td>
                    <span style="font-size:11px; display:block; color:var(--text-muted);">رئيسي: <strong style="color:#fff;">${prod.mainStock}</strong></span>
                    <span style="font-size:11px; display:block; color:var(--text-muted);">معرض: <strong style="color:var(--gold-primary);">${prod.showroomStock}</strong></span>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // 4. Update the high-level report metric cards
        const posCard = document.getElementById('report-pos-sales-qty');
        const onlineCard = document.getElementById('report-online-sales-qty');
        const revCard = document.getElementById('report-total-sales-revenue');

        if (posCard) posCard.innerText = `${totalPOSQty} وحدة`;
        if (onlineCard) onlineCard.innerText = `${totalOnlineQty} وحدة`;
        if (revCard) revCard.innerText = `${totalRevenue.toLocaleString()} ج.م`;
    };

    // --- Dynamic Delivery Men Performance Report ---
    window.generateDeliveryReport = () => {
        const role = sessionStorage.getItem('user_role');
        if (role !== 'manager') return;

        const deliveryMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        const onlineOrders = JSON.parse(localStorage.getItem('zain_online_orders') || '[]');
        const tbody = document.getElementById('delivery-reports-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (deliveryMen.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:var(--text-muted); padding:30px;">لا يوجد مناديب مسجلون لعرض تقارير الأداء.</td></tr>';
            return;
        }

        deliveryMen.forEach(man => {
            const manOrders = onlineOrders.filter(o => o.deliveryManId === man.id);
            const totalAssigned = manOrders.length;
            const completed = manOrders.filter(o => o.status === 'delivered').length;
            const notReceived = manOrders.filter(o => o.status === 'not_received').length;
            const pending = manOrders.filter(o => o.status === 'pending').length;
            
            const successRate = totalAssigned > 0 
                ? `${Math.round((completed / (completed + notReceived || 1)) * 100)}%` 
                : '—';
            
            const totalCollected = manOrders
                .filter(o => o.status === 'delivered')
                .reduce((acc, o) => acc + (o.total || 0), 0);

            const totalShippingEarned = manOrders
                .filter(o => o.status === 'delivered')
                .reduce((acc, o) => acc + (o.shippingCost || 0), 0);

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:700; color:#fff;">🚚 ${man.name}</td>
                <td><code style="background:rgba(212,175,55,0.1); color:var(--gold-primary); padding:3px 8px; border-radius:4px;">${man.username}</code></td>
                <td style="font-weight:bold;">${totalAssigned} أوردر</td>
                <td style="color:#10b981; font-weight:bold;"><i class="fas fa-check-circle"></i> ${completed} شحنة</td>
                <td style="color:#ef4444; font-weight:bold;"><i class="fas fa-times-circle"></i> ${notReceived} شحنة</td>
                <td style="color:#f59e0b; font-weight:bold;"><i class="fas fa-clock"></i> ${pending} شحنة</td>
                <td style="font-weight:bold; color:var(--gold-primary);">${successRate}</td>
                <td style="color:#10b981; font-weight:bold;">${totalCollected.toLocaleString()} ج.م</td>
                <td style="color:var(--gold-primary); font-weight:bold;">${totalShippingEarned.toLocaleString()} ج.م</td>
            `;
            tbody.appendChild(tr);
        });
    };

    // --- Export helper that works with XLSX or falls back to CSV ---
    window.downloadSpreadsheet = (rows, fileName, sheetName) => {
        if (window.XLSX && XLSX.utils && typeof XLSX.writeFile === 'function') {
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.aoa_to_sheet(rows);
            if (sheetName) {
                XLSX.utils.book_append_sheet(wb, ws, sheetName);
            } else {
                XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
            }
            XLSX.writeFile(wb, fileName);
            return;
        }

        const csvText = rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
        const blob = new Blob(["\uFEFF" + csvText], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const csvFileName = fileName.endsWith('.xlsx') ? fileName.replace(/\.xlsx$/i, '.csv') : fileName;
        link.href = URL.createObjectURL(blob);
        link.setAttribute('download', csvFileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    // --- Excel Export: Delivery Men Performance Reports ---
    window.exportDeliveryReportsToExcel = () => {
        const role = sessionStorage.getItem('user_role');
        if (role !== 'manager') {
            alert('❌ هذه الوظيفة للمدير فقط!');
            return;
        }

        const deliveryMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        const onlineOrders = JSON.parse(localStorage.getItem('zain_online_orders') || '[]');

        if (deliveryMen.length === 0) {
            alert('⚠️ لا توجد بيانات مناديب لتصديرها حالياً!');
            return;
        }

        const rows = [[
            'اسم المندوب', 'اسم المستخدم', 'الرقم القومي', 'رقم اللوحة',
            'إجمالي الطلبات المسندة',
            'شحنات مكتملة (تم التسليم)',
            'شحنات مرتجعة (لم يستلم)',
            'شحنات قيد التوصيل',
            'نسبة نجاح التوصيل',
            'إجمالي قيمة الفواتير الموصلة (ج.م)',
            'إجمالي رسوم التوصيل المحققة (ج.م)',
            'تاريخ الانضمام'
        ]];

        deliveryMen.forEach(man => {
            const manOrders = onlineOrders.filter(o => o.deliveryManId === man.id);
            const totalAssigned = manOrders.length;
            const completed = manOrders.filter(o => o.status === 'delivered').length;
            const notReceived = manOrders.filter(o => o.status === 'not_received').length;
            const pending = manOrders.filter(o => o.status === 'pending').length;
            
            const successRate = totalAssigned > 0 
                ? `${Math.round((completed / (completed + notReceived || 1)) * 100)}%` 
                : '—';
            
            const totalCollected = manOrders
                .filter(o => o.status === 'delivered')
                .reduce((acc, o) => acc + (o.total || 0), 0);

            const totalShippingEarned = manOrders
                .filter(o => o.status === 'delivered')
                .reduce((acc, o) => acc + (o.shippingCost || 0), 0);

            rows.push([
                man.name, man.username, man.nationalId || '—', man.motorcycleNo || '—',
                totalAssigned, completed, notReceived, pending,
                successRate, totalCollected, totalShippingEarned,
                man.joinDate
            ]);
        });

        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        window.downloadSpreadsheet(rows, `تقرير_أداء_المناديب_زين_${dateStr}.xlsx`, 'أداء المناديب');

        alert('✅ تم تصدير تقرير أداء مناديب التوصيل بنجاح إلى ملف Excel!');
    };

    // --- Excel Export: Sales Reports (Products In/Out) ---
    window.exportReportsToExcel = () => {
        const role = sessionStorage.getItem('user_role');
        if (role !== 'manager') {
            alert('❌ هذه الوظيفة للمدير فقط!');
            return;
        }

        const products  = JSON.parse(localStorage.getItem('zain_products')) || [];
        const posSales  = JSON.parse(localStorage.getItem('zain_pos_sales')) || [];
        const onlineOrders = JSON.parse(localStorage.getItem('zain_online_orders')) || [];

        if (products.length === 0) {
            alert('⚠️ لا توجد بيانات لتصديرها حالياً!');
            return;
        }

        const rows = [[
            'اسم المنتج', 'كود SKU', 'الباركود', 'التصنيف',
            'سعر البيع (ج.م)',
            'مبيعات المعرض POS (وحدة)',
            'مبيعات أونلاين (وحدة)',
            'إجمالي المباع (وحدة)',
            'إجمالي الإيرادات (ج.م)',
            'مخزون رئيسي', 'مخزون معرض',
            'آخر تحديث'
        ]];

        products.forEach(prod => {
            const posQty = posSales
                .filter(s => s.productId === prod.id || s.productName === prod.name)
                .reduce((acc, s) => acc + s.qty, 0);

            let onlineQty = 0;
            onlineOrders.forEach(order => {
                if (order.status === 'delivered') {
                    const it = order.items.find(i => i.id === prod.id || i.name === prod.name);
                    if (it) onlineQty += it.qty;
                }
            });

            const totalSold = posQty + onlineQty;
            const revenue   = totalSold * prod.price;

            rows.push([
                prod.name, prod.id, prod.barcode, prod.category,
                prod.price,
                posQty, onlineQty, totalSold, revenue,
                prod.mainStock, prod.showroomStock,
                prod.lastUpdate
            ]);
        });

        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        window.downloadSpreadsheet(rows, `تقرير_المنتجات_زين_${dateStr}.xlsx`, 'تقرير حركة المنتجات');

        alert('✅ تم تصدير تقرير المنتجات (الوارد والصادر) بنجاح إلى ملف Excel!');
    };

    // --- Excel Export: Online Orders ---
    window.exportOnlineOrdersToExcel = () => {
        const orders = JSON.parse(localStorage.getItem('zain_online_orders')) || [];

        if (orders.length === 0) {
            alert('⚠️ لا توجد طلبات أونلاين لتصديرها حالياً!');
            return;
        }

        const rows = [[
            'رقم الطلب', 'اسم العميل', 'هاتف العميل', 'إيميل العميل',
            'العنوان', 'المنتجات المطلوبة', 'إجمالي الطلب (ج.م)',
            'تاريخ الطلب', 'حالة الطلب'
        ]];

        const statusMap = {
            pending:      'قيد الانتظار',
            delivered:    'تم التوصيل',
            not_received: 'لم يستلم',
            cancelled:    'ملغي'
        };

        orders.forEach(order => {
            const itemsText = order.items.map(i => `${i.name} (${i.qty}×${i.price}ج.م)`).join(' | ');
            rows.push([
                order.id,
                order.customer.name,
                order.customer.phone,
                order.customer.email || '---',
                order.customer.address,
                itemsText,
                order.total,
                order.date,
                statusMap[order.status] || order.status
            ]);
        });

        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        window.downloadSpreadsheet(rows, `طلبات_أونلاين_زين_${dateStr}.xlsx`, 'الطلبات الأونلاين');

        alert('✅ تم تصدير الطلبات الإلكترونية بنجاح إلى ملف Excel!');
    };

    // Toggle password display for representative passwords in the admin table
    window.togglePasswordDisplay = (el, password) => {
        if (el.innerText.trim() === '👁️ عرض كلمة المرور') {
            el.innerText = password;
            el.style.color = '#10b981'; // success green
            el.style.background = 'rgba(16, 185, 129, 0.1)';
        } else {
            el.innerText = '👁️ عرض كلمة المرور';
            el.style.color = 'var(--gold-primary)'; // brand gold
            el.style.background = 'rgba(212, 175, 55, 0.1)';
        }
    };

    // Load & Render delivery men table
    window.loadDeliveryMen = () => {
        const dMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        const tbody = document.getElementById('delivery-men-tbody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (dMen.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--text-muted); padding:30px;">لا يوجد مناديب مسجلون حتى الآن. اضغط «إضافة مندوب جديد» لبدء التسجيل.</td></tr>';
        }

        dMen.forEach((man, index) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:700; color:#fff;">${man.name}</td>
                <td><code style="background:rgba(212,175,55,0.1); color:var(--gold-primary); padding:3px 8px; border-radius:4px;">${man.username}</code></td>
                <td style="font-family:monospace; font-size:12px; color:var(--text-muted);">${man.nationalId || '—'}</td>
                <td style="font-weight:600; color:#10b981;">${man.motorcycleNo || '—'}</td>
                <td style="color:var(--text-muted);">${man.licenseNo || '—'}</td>
                <td>
                    <span class="password-toggle" onclick="togglePasswordDisplay(this, '${man.password}')" style="cursor:pointer; background:rgba(212,175,55,0.1); color:var(--gold-primary); padding:4px 10px; border-radius:6px; font-size:12px; font-weight:700; transition: var(--transition);" title="اضغط لعرض كلمة المرور">
                        👁️ عرض كلمة المرور
                    </span>
                </td>
                <td>
                    <button onclick="deleteDeliveryMan('${man.id}')" style="background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); color:#ef4444; padding:6px 12px; border-radius:6px; cursor:pointer; font-family:inherit; font-weight:700; font-size:12px;">
                        <i class="fas fa-trash-alt"></i> حذف
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });

        // Update stat
        const statEl = document.getElementById('stat-total-delivery-men');
        if (statEl) statEl.innerText = `${dMen.length} مندوب`;
        const homeStatEl = document.getElementById('stat-delivery-count');
        if (homeStatEl) homeStatEl.innerText = `${dMen.length} مندوب`;
    };

    // Open Add Delivery Man Modal
    window.openAddDeliveryManModal = () => {
        const html = `
            <form id="add-delivery-man-form" onsubmit="handleAddDeliveryMan(event)">
                <div class="modal-form-group">
                    <label>الاسم الكامل للمندوب</label>
                    <input type="text" id="dm-name" required placeholder="مثال: كابتن أحمد محمد">
                </div>
                <div class="modal-form-group">
                    <label>اسم المستخدم (للدخول للنظام)</label>
                    <input type="text" id="dm-username" required placeholder="مثال: ahmed" style="direction:ltr; text-align:left;">
                </div>
                <div class="modal-form-group">
                    <label>كلمة المرور</label>
                    <input type="password" id="dm-password" required placeholder="على الأقل 4 أحرف / أرقام" style="direction:ltr; text-align:left;">
                </div>
                <div class="modal-form-group">
                    <label>الرقم القومي (14 رقم)</label>
                    <input type="text" id="dm-national-id" maxlength="14" placeholder="مثال: 29901011234567" style="direction:ltr; text-align:left;">
                </div>
                <div class="modal-form-group">
                    <label>رقم المكنة / لوحة الدراجة</label>
                    <input type="text" id="dm-motorcycle" placeholder="مثال: 9876 أ ب ج">
                </div>
                <div class="modal-form-group">
                    <label>رقم الرخصة / البطاقة</label>
                    <input type="text" id="dm-license" placeholder="مثال: 12345678" style="direction:ltr; text-align:left;">
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" onclick="closeModal()">إلغاء</button>
                    <button type="submit" class="btn btn-primary">✅ إضافة المندوب</button>
                </div>
            </form>
        `;
        openModal('إضافة مندوب توصيل جديد', html);
    };

    // Handle Add Delivery Man Form Submit
    window.handleAddDeliveryMan = (e) => {
        e.preventDefault();
        const name       = document.getElementById('dm-name').value.trim();
        const username   = document.getElementById('dm-username').value.trim();
        const password   = document.getElementById('dm-password').value.trim();
        const nationalId = document.getElementById('dm-national-id').value.trim();
        const motorcycle = document.getElementById('dm-motorcycle').value.trim();
        const license    = document.getElementById('dm-license').value.trim();

        if (!name || !username || !password) {
            alert('⚠️ الرجاء إدخال الاسم، اسم المستخدم، وكلمة المرور على الأقل!');
            return;
        }

        const dMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');

        // Check username uniqueness
        if (dMen.find(d => d.username === username)) {
            alert('⚠️ اسم المستخدم هذا مستخدم بالفعل! اختر اسم مستخدم آخر.');
            return;
        }
        if (['المدير', 'زين'].includes(username)) {
            alert('⚠️ اسم المستخدم هذا محجوز للنظام! اختر اسم آخر.');
            return;
        }

        const newMan = {
            id:           `DM-${Date.now()}`,
            name,
            username,
            password,
            nationalId,
            motorcycleNo: motorcycle,
            licenseNo:    license,
            joinDate:     getFormattedNow()
        };

        dMen.push(newMan);
        localStorage.setItem('zain_delivery_men', JSON.stringify(dMen));
        closeModal();
        loadDeliveryMen();
        alert(`✅ تم تسجيل المندوب "${name}" بنجاح! يمكنه الآن تسجيل الدخول باستخدام: ${username}`);
    };

    // Delete Delivery Man
    window.deleteDeliveryMan = (manId) => {
        if (!confirm('هل أنت متأكد من حذف هذا المندوب نهائياً من النظام؟')) return;
        let dMen = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        const man = dMen.find(d => d.id === manId);
        dMen = dMen.filter(d => d.id !== manId);
        localStorage.setItem('zain_delivery_men', JSON.stringify(dMen));
        loadDeliveryMen();
        if (man) alert(`🗑️ تم حذف المندوب "${man.name}" بنجاح.`);
    };

    // Update delivery men stats from orders
    window.updateDeliveryMenStats = (orders) => {
        const completed = orders.filter(o => o.status === 'delivered').length;
        const pending   = orders.filter(o => o.status === 'pending').length;
        const elComp = document.getElementById('stat-completed-deliveries');
        const elPend = document.getElementById('stat-pending-deliveries');
        if (elComp) elComp.innerText = `${completed} شحنة`;
        if (elPend) elPend.innerText = `${pending} شحنة`;
    };

    // ===== Delivery Men Export/Import Helpers =====
    window.exportDeliveryMen = function() {
        try {
            const data = localStorage.getItem('zain_delivery_men') || '[]';
            const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `zain_delivery_men_${new Date().toISOString().slice(0,10)}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            alert('✅ تم تنزيل ملف المناديب. يمكنك مشاركته أو رفعه على جهاز المندوب.');
        } catch (e) {
            console.error('Export failed:', e);
            alert('⚠️ فشل تصدير ملف المناديب. راجع الكونسول.');
        }
    };

    window.triggerImportDeliveryMen = function() {
        const input = document.getElementById('delivery-men-file-input');
        if (!input) return alert('⚠️ عنصر اختيار الملف غير موجود.');
        input.value = null;
        input.onchange = handleImportFile;
        input.click();
    };

    function handleImportFile(e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function(evt) {
            try {
                const text = evt.target.result;
                importDeliveryMenFromText(text);
            } catch (err) {
                console.error('File read error:', err);
                alert('⚠️ فشل قراءة الملف. تأكد أنه بصيغة JSON صحيحة.');
            }
        };
        reader.readAsText(file, 'utf-8');
    }

    function importDeliveryMenFromText(text) {
        try {
            const arr = JSON.parse(text || '[]');
            if (!Array.isArray(arr)) return alert('⚠️ صيغة الملف غير صحيحة. يجب أن يكون مصفوفة من الكائنات.');

            if (!confirm(`هل تريد استيراد ${arr.length} مندوب؟ اضغط OK للدمج (غير متكرر حسب اسم المستخدم) أو Cancel للإلغاء.`)) {
                return;
            }

            const existing = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
            const merged = existing.slice();
            let added = 0;
            arr.forEach(item => {
                if (!item || !item.username) return;
                const exists = merged.find(m => m.username === item.username);
                if (!exists) {
                    // ensure id
                    if (!item.id) item.id = `DM-${Date.now()}-${Math.floor(Math.random()*1000)}`;
                    merged.push(item);
                    added++;
                }
            });

            localStorage.setItem('zain_delivery_men', JSON.stringify(merged));
            if (typeof window.saveDeliveryMen === 'function') {
                saveDeliveryMen(merged).then(() => console.log('✅ Remote delivery men updated')).catch(err => console.warn('Remote save failed:', err));
            }
            if (typeof window.loadDeliveryMen === 'function') window.loadDeliveryMen();
            alert(`✅ تم استيراد البيانات. ${added} مندوب جديد أضيف.`);
        } catch (e) {
            console.error('Import error:', e);
            alert('⚠️ فشل استيراد الملف. تأكد من تنسيقه بشكل صحيح.');
        }
    }

    // Load delivery men on nav click
    document.querySelectorAll('.nav-item').forEach(item => {
        if (item.getAttribute('data-target') === 'delivery-men-section') {
            item.addEventListener('click', () => {
                loadDeliveryMen();
            });
        }
    });

    // Initial load of delivery men table if section is active
    loadDeliveryMen();

    // ============================================================
    // SESSION RESTORATION: Check if user was already logged in
    // (handles page refresh without losing login state)
    // ============================================================
    (function restoreSession() {
        const isLoggedIn = sessionStorage.getItem('zain_logged_in') === 'true';
        const userRole = sessionStorage.getItem('user_role');
        const overlay = document.getElementById('login-overlay');

        if (isLoggedIn && userRole) {
            if (overlay) overlay.classList.add('hidden');
            applyPermissionsToUI();
        } else {
            if (overlay) overlay.classList.remove('hidden');
        }
    })();

});
