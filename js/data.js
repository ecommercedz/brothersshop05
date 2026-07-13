// Brothers Shop - Data Layer
// Improved: Better Firebase integration, robust fallback handling, localStorage persistence

const algeriaData = {
    1: { name: "Adrar", communes: [] }, 2: { name: "Chlef", communes: [] }, 3: { name: "Laghouat", communes: [] },
    4: { name: "Oum El Bouaghi", communes: [] }, 5: { name: "Batna", communes: [] }, 6: { name: "Bejaia", communes: [] },
    7: { name: "Biskra", communes: [] }, 8: { name: "Bechar", communes: [] }, 9: { name: "Blida", communes: [] },
    10: { name: "Bouira", communes: [] }, 11: { name: "Tamanrasset", communes: [] }, 12: { name: "Tebessa", communes: [] },
    13: { name: "Tlemcen", communes: [] }, 14: { name: "Tiaret", communes: [] }, 15: { name: "Tizi Ouzou", communes: [] },
    16: { name: "Algiers", communes: [] }, 17: { name: "Djelfa", communes: [] }, 18: { name: "Jijel", communes: [] },
    19: { name: "Setif", communes: [] }, 20: { name: "Saida", communes: [] }, 21: { name: "Skikda", communes: [] },
    22: { name: "Sidi Bel Abbes", communes: [] }, 23: { name: "Annaba", communes: [] }, 24: { name: "Guelma", communes: [] },
    25: { name: "Constantine", communes: [] }, 26: { name: "Medea", communes: [] }, 27: { name: "Mostaganem", communes: [] },
    28: { name: "M'Sila", communes: [] }, 29: { name: "Mascara", communes: [] }, 30: { name: "Ouargla", communes: [] },
    31: { name: "Oran", communes: [] }, 32: { name: "El Bayadh", communes: [] }, 33: { name: "Illizi", communes: [] },
    34: { name: "Bordj Bou Arreridj", communes: [] }, 35: { name: "Boumerdes", communes: [] }, 36: { name: "El Tarf", communes: [] },
    37: { name: "Tindouf", communes: [] }, 38: { name: "Tissemsilt", communes: [] }, 39: { name: "El Oued", communes: [] },
    40: { name: "Khenchela", communes: [] }, 41: { name: "Souk Ahras", communes: [] }, 42: { name: "Tipaza", communes: [] },
    43: { name: "Mila", communes: [] }, 44: { name: "Ain Defla", communes: [] }, 45: { name: "Naama", communes: [] },
    46: { name: "Ain Temouchent", communes: [] }, 47: { name: "Ghardaia", communes: [] }, 48: { name: "Relizane", communes: [] },
    49: { name: "El Mghair", communes: [] }, 50: { name: "El Meniaa", communes: [] }, 51: { name: "Ouled Djellal", communes: [] },
    52: { name: "Bordj Baji Mokhtar", communes: [] }, 53: { name: "Beni Abbes", communes: [] }, 54: { name: "Timimoun", communes: [] },
    55: { name: "Touggourt", communes: [] }, 56: { name: "Djanet", communes: [] }, 57: { name: "In Salah", communes: [] },
    58: { name: "In Guezzam", communes: [] }
};

const defaultDeliveryPrices = {
    16: 400, 31: 400, 9: 400, 35: 400, 42: 400,
    15: 500, 19: 500, 25: 500, 23: 500, 21: 500,
    1: 800, 11: 800, 33: 800, 37: 800, 56: 800, 57: 800, 58: 800
};
const defaultDeliveryPrice = 600;

// Load from localStorage first (as cache), then update from Firestore
let productsData = JSON.parse(localStorage.getItem('brothers_shop_products')) || [];
let ordersData = JSON.parse(localStorage.getItem('brothers_shop_orders')) || [];
let storeSettings = JSON.parse(localStorage.getItem('brothers_shop_settings')) || {
    name: "Brothers Shop", phone: "0550000000", whatsapp: "213550000000",
    email: "contact@brothers-shop.dz", description: "Brothers Shop - أفضل متجر إلكتروني في الجزائر"
};
let algeriaDataLive = Object.assign({}, algeriaData);
let wilayaPricesLive = JSON.parse(localStorage.getItem('brothers_shop_wilaya_prices')) || {};

const adminCredentials = { username: "brothers", password: "BS2026" };

function formatPrice(price) { 
    if (price === undefined || price === null) return '0 دج';
    return price.toLocaleString('ar-DZ') + ' دج'; 
}

function generateOrderId() { return 'BS' + Date.now().toString().slice(-6); }

function getProductById(id) { 
    for (var i = 0; i < productsData.length; i++) {
        if (productsData[i].id === id || productsData[i].id === parseInt(id)) return productsData[i];
    }
    return null;
}

function getActiveProducts() { 
    return productsData.filter(function(p) { return p.active !== false; }); 
}

function getDeliveryPrice(wilayaId) {
    if (wilayaPricesLive[wilayaId]) return wilayaPricesLive[wilayaId];
    var wilaya = algeriaDataLive[wilayaId];
    if (wilaya && wilaya.deliveryPrice) return wilaya.deliveryPrice;
    return defaultDeliveryPrices[wilayaId] || defaultDeliveryPrice;
}

function getOrderStats() {
    var total = ordersData.length;
    var pending = 0, confirmed = 0, shipped = 0, delivered = 0, cancelled = 0, revenue = 0;
    for (var i = 0; i < ordersData.length; i++) {
        var o = ordersData[i];
        if (o.status === 'pending') pending++;
        else if (o.status === 'confirmed') confirmed++;
        else if (o.status === 'shipped') shipped++;
        else if (o.status === 'delivered') delivered++;
        else if (o.status === 'cancelled') cancelled++;
        if (o.status !== 'cancelled') revenue += (o.totalPrice || 0);
    }
    return { total: total, pending: pending, confirmed: confirmed, shipped: shipped, delivered: delivered, cancelled: cancelled, revenue: revenue };
}

function getOrdersByWilaya() {
    var stats = {};
    for (var i = 0; i < ordersData.length; i++) {
        var order = ordersData[i];
        if (order.status !== 'cancelled') stats[order.wilaya] = (stats[order.wilaya] || 0) + 1;
    }
    return stats;
}

function getStatusLabel(status) {
    var labels = { 'pending': 'قيد الانتظار', 'confirmed': 'تم التأكيد', 'shipped': 'تم الشحن', 'delivered': 'تم التوصيل', 'cancelled': 'ملغى' };
    return labels[status] || status;
}

function exportOrdersToCSV() {
    var headers = ['رقم الطلب','التاريخ','الاسم','اللقب','الهاتف','الولاية','البلدية','المنتج','السعر','التوصيل','الاجمالي','الحالة'];
    var csv = headers.join(',') + '\n';
    for (var i = 0; i < ordersData.length; i++) {
        var order = ordersData[i];
        var date = order.date ? new Date(order.date).toLocaleString('ar-DZ') : 
                   (order.createdAt && order.createdAt.toDate ? new Date(order.createdAt.toDate()).toLocaleString('ar-DZ') : new Date().toLocaleString('ar-DZ'));
        var wilayaName = (algeriaDataLive[order.wilaya] && algeriaDataLive[order.wilaya].name) || order.wilaya || '';
        var row = [order.id || '', date, order.firstName || '', order.lastName || '', order.phone || '', wilayaName, order.commune || '', order.productName || '', order.productPrice || 0, order.deliveryPrice || 0, order.totalPrice || 0, order.status || 'pending'];
        csv += row.join(',') + '\n';
    }
    return csv;
}

function isAdminLoggedIn() { 
    try { return sessionStorage.getItem('brothers_shop_admin') === 'true'; } catch (e) { return false; }
}

function loginAdmin(username, password) {
    if (username === adminCredentials.username && password === adminCredentials.password) {
        try { sessionStorage.setItem('brothers_shop_admin', 'true'); } catch (e) {}
        return true;
    }
    return false;
}

function logoutAdmin() { 
    try { sessionStorage.removeItem('brothers_shop_admin'); } catch (e) {}
}

function getStoreSettings() { 
    try {
        if (typeof firebaseDB !== 'undefined' && firebaseDB.getStoreSettings) {
            var fbSettings = firebaseDB.getStoreSettings();
            if (fbSettings && fbSettings.name) storeSettings = Object.assign({}, storeSettings, fbSettings);
        }
    } catch (e) {}
    return storeSettings; 
}

// ===== WAIT FOR FIREBASE (like admin.js) =====
function waitForFirebase(callback, attempts) {
    attempts = attempts || 0;
    if (typeof firebaseDB !== 'undefined' && firebaseDB.firebaseReady && firebaseDB.db) {
        callback();
    } else {
        if (attempts < 60) {
            setTimeout(function() { waitForFirebase(callback, attempts + 1); }, 500);
        } else {
            console.warn('Firebase not available after 30s, using cached localStorage data');
            // Data already loaded from localStorage at top of file
            callback();
        }
    }
}

function initFirestoreListeners() {
    waitForFirebase(function() {
        try {
            if (firebaseDB.listenToProducts) {
                firebaseDB.listenToProducts(function(products) {
                    productsData = products;
                    localStorage.setItem('brothers_shop_products', JSON.stringify(productsData));
                    window.dispatchEvent(new CustomEvent('productsUpdated', { detail: products }));
                });
            }
            if (firebaseDB.listenToOrders) {
                firebaseDB.listenToOrders(function(orders) {
                    ordersData = orders;
                    localStorage.setItem('brothers_shop_orders', JSON.stringify(ordersData));
                    window.dispatchEvent(new CustomEvent('ordersUpdated', { detail: orders }));
                });
            }
            if (firebaseDB.listenToSettings) {
                firebaseDB.listenToSettings(function(settings) {
                    if (settings && settings.name) {
                        storeSettings = Object.assign({}, storeSettings, settings);
                        localStorage.setItem('brothers_shop_settings', JSON.stringify(storeSettings));
                        window.dispatchEvent(new CustomEvent('settingsUpdated', { detail: storeSettings }));
                    }
                });
            }
            if (firebaseDB.listenToWilayas) {
                firebaseDB.listenToWilayas(function(wilayas) {
                    if (wilayas && Object.keys(wilayas).length > 0) {
                        algeriaDataLive = wilayas;
                        window.dispatchEvent(new CustomEvent('wilayasUpdated', { detail: algeriaDataLive }));
                    }
                });
            }
            if (firebaseDB.listenToWilayaPrices) {
                firebaseDB.listenToWilayaPrices(function(prices) {
                    if (prices) {
                        wilayaPricesLive = prices;
                        localStorage.setItem('brothers_shop_wilaya_prices', JSON.stringify(wilayaPricesLive));
                        window.dispatchEvent(new CustomEvent('wilayaPricesUpdated', { detail: wilayaPricesLive }));
                    }
                });
            }
            if (firebaseDB.initializeDatabase) {
                firebaseDB.initializeDatabase().then(function() { console.log('Firestore initialized'); })
                .catch(function(err) { console.warn('Firestore init warning:', err.message); });
            }
        } catch (error) { console.error('Firestore listeners error:', error); }
    });
}

// Dispatch cached data immediately on load so pages show something while waiting for Firestore
if (productsData.length > 0) {
    setTimeout(function() {
        window.dispatchEvent(new CustomEvent('productsUpdated', { detail: productsData }));
    }, 50);
}
if (storeSettings.name !== 'Brothers Shop') {
    setTimeout(function() {
        window.dispatchEvent(new CustomEvent('settingsUpdated', { detail: storeSettings }));
    }, 50);
}

document.addEventListener('DOMContentLoaded', function() { 
    setTimeout(initFirestoreListeners, 100); 
});
