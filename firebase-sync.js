// firebase-sync.js
// Shared Firebase sync code for the Zain Perfume project.
// Default Firebase configuration. You can override this by creating
// a file `firebase-config.js` in the project root that sets
// `window.FIREBASE_CONFIG = { ... }` before `firebase-sync.js` is loaded.
const DEFAULT_FIREBASE_CONFIG = {
    apiKey: "YOUR_FIREBASE_API_KEY",
    authDomain: "YOUR_FIREBASE_AUTH_DOMAIN",
    databaseURL: "YOUR_FIREBASE_DATABASE_URL",
    projectId: "YOUR_FIREBASE_PROJECT_ID",
    storageBucket: "YOUR_FIREBASE_STORAGE_BUCKET",
    messagingSenderId: "YOUR_FIREBASE_MESSAGING_SENDER_ID",
    appId: "YOUR_FIREBASE_APP_ID"
};

const FIREBASE_CONFIG = (typeof window !== 'undefined' && window.FIREBASE_CONFIG) ? window.FIREBASE_CONFIG : DEFAULT_FIREBASE_CONFIG;

window.firebaseSync = window.firebaseSync || {
    initialized: false,
    remoteReady: false,
    ordersCache: []
};

window.isFirebaseConfigValid = function() {
    const requiredKeys = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
    return requiredKeys.every((key) => {
        const value = FIREBASE_CONFIG[key];
        return value && typeof value === 'string' && !value.includes('YOUR_FIREBASE_');
    });
};

window.initFirebaseSync = function() {
    if (window.firebaseSync.initialized) {
        return window.firebaseSync.remoteReady;
    }
    window.firebaseSync.initialized = true;

    if (typeof firebase === 'undefined' || !firebase.database) {
        console.warn('Firebase SDK is not loaded. Remote sync is disabled.');
        return false;
    }

    if (!window.isFirebaseConfigValid()) {
        console.warn('Firebase config in firebase-sync.js is not set. Remote sync is disabled.');
        return false;
    }

    try {
        firebase.initializeApp(FIREBASE_CONFIG);
        window.firebaseSync.db = firebase.database();
        window.firebaseSync.ordersRef = firebase.database().ref('zain_online_orders');
        window.firebaseSync.remoteReady = true;
        return true;
    } catch (error) {
        console.warn('Firebase initialization failed:', error);
        return false;
    }
};

window.getSyncedOnlineOrders = function() {
    if (window.firebaseSync.remoteReady && Array.isArray(window.firebaseSync.ordersCache)) {
        return window.firebaseSync.ordersCache.slice();
    }
    try {
        return JSON.parse(localStorage.getItem('zain_online_orders') || '[]');
    } catch (error) {
        console.warn('Failed to parse local orders cache:', error);
        return [];
    }
};

window.cacheLocalOnlineOrders = function(orders) {
    try {
        localStorage.setItem('zain_online_orders', JSON.stringify(orders || []));
    } catch (error) {
        console.warn('Failed to cache local online orders:', error);
    }
};

window.subscribeToFirebaseOrders = function(onUpdate) {
    if (!window.initFirebaseSync()) return false;
    if (!window.firebaseSync.ordersRef) return false;

    window.firebaseSync.ordersRef.on('value', (snapshot) => {
        const value = snapshot.val();
        const orders = value ? Object.values(value) : [];
        window.firebaseSync.ordersCache = orders;
        window.cacheLocalOnlineOrders(orders);
        if (typeof onUpdate === 'function') onUpdate(orders);
    }, (error) => {
        console.warn('Firebase orders subscription error:', error);
    });

    return true;
};

window.saveOrderToFirebase = function(order) {
    if (!window.initFirebaseSync()) return Promise.reject(new Error('Firebase not configured'));
    return firebase.database().ref(`zain_online_orders/${order.id}`).set(order).then(() => {
        const orders = window.getSyncedOnlineOrders();
        const index = orders.findIndex((o) => o.id === order.id);
        if (index >= 0) orders[index] = order;
        else orders.unshift(order);
        window.cacheLocalOnlineOrders(orders);
        window.firebaseSync.ordersCache = orders;
        return order;
    });
};

window.updateFirebaseOrder = function(orderId, updates) {
    if (!window.initFirebaseSync()) return Promise.reject(new Error('Firebase not configured'));
    return firebase.database().ref(`zain_online_orders/${orderId}`).update(updates).then(() => {
        const orders = window.getSyncedOnlineOrders();
        const order = orders.find((o) => o.id === orderId);
        if (order) Object.assign(order, updates);
        window.cacheLocalOnlineOrders(orders);
        window.firebaseSync.ordersCache = orders;
        return order;
    });
};

window.removeRemoteOrders = function() {
    if (!window.initFirebaseSync()) return Promise.reject(new Error('Firebase not configured'));
    return firebase.database().ref('zain_online_orders').remove();
};

window.saveLocalOrder = function(order) {
    const orders = window.getSyncedOnlineOrders();
    orders.unshift(order);
    window.cacheLocalOnlineOrders(orders);
    window.firebaseSync.ordersCache = orders;
    return orders;
};

window.saveOnlineOrder = function(order) {
    if (window.initFirebaseSync()) {
        return window.saveOrderToFirebase(order).catch((error) => {
            console.warn('Firebase save failed, falling back to local storage:', error);
            window.saveLocalOrder(order);
            return order;
        });
    }
    window.saveLocalOrder(order);
    return Promise.resolve(order);
};

window.updateOnlineOrder = function(orderId, updates) {
    if (window.initFirebaseSync()) {
        return window.updateFirebaseOrder(orderId, updates).catch((error) => {
            console.warn('Firebase update failed, falling back to local storage:', error);
            const orders = window.getSyncedOnlineOrders();
            const order = orders.find((o) => o.id === orderId);
            if (!order) return null;
            Object.assign(order, updates);
            window.cacheLocalOnlineOrders(orders);
            window.firebaseSync.ordersCache = orders;
            return order;
        });
    }
    const orders = window.getSyncedOnlineOrders();
    const order = orders.find((o) => o.id === orderId);
    if (!order) return Promise.resolve(null);
    Object.assign(order, updates);
    window.cacheLocalOnlineOrders(orders);
    return Promise.resolve(order);
};

window.deleteAllOnlineOrders = function() {
    if (window.initFirebaseSync()) {
        return window.removeRemoteOrders().then(() => {
            window.cacheLocalOnlineOrders([]);
            window.firebaseSync.ordersCache = [];
            return [];
        });
    }
    localStorage.removeItem('zain_online_orders');
    window.firebaseSync.ordersCache = [];
    return Promise.resolve([]);
};

// Delivery men sync helpers
window.getDeliveryMen = function() {
    try {
        const local = JSON.parse(localStorage.getItem('zain_delivery_men') || '[]');
        if (window.initFirebaseSync()) {
            return window.firebaseSync.db.ref('zain_delivery_men').once('value').then((snapshot) => {
                const val = snapshot.val();
                const arr = val ? Object.values(val) : [];
                try { localStorage.setItem('zain_delivery_men', JSON.stringify(arr)); } catch(e){}
                return arr;
            }).catch((err) => {
                console.warn('Failed to fetch delivery men from Firebase:', err);
                return local;
            });
        }
        return Promise.resolve(local);
    } catch (e) {
        console.warn('getDeliveryMen parse error:', e);
        return Promise.resolve([]);
    }
};

window.saveDeliveryMen = function(menArray) {
    try {
        const arr = Array.isArray(menArray) ? menArray : (JSON.parse(localStorage.getItem('zain_delivery_men') || '[]'));
        try { localStorage.setItem('zain_delivery_men', JSON.stringify(arr)); } catch(e){}
        if (window.initFirebaseSync()) {
            const obj = {};
            arr.forEach(m => { obj[m.id] = m; });
            return window.firebaseSync.db.ref('zain_delivery_men').set(obj).then(() => arr).catch((err) => {
                console.warn('Failed to save delivery men to Firebase:', err);
                return arr;
            });
        }
        return Promise.resolve(arr);
    } catch (e) {
        console.warn('saveDeliveryMen error:', e);
        return Promise.resolve([]);
    }
};
