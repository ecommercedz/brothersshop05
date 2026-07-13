// Firebase Configuration - Brothers Shop (Firestore Version)
// Improved: Better error handling, offline support, graceful degradation

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { 
    getFirestore, 
    collection, 
    doc, 
    onSnapshot, 
    addDoc, 
    setDoc, 
    updateDoc, 
    deleteDoc, 
    getDocs,
    getDoc,
    query,
    orderBy,
    serverTimestamp,
    enableIndexedDbPersistence
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyB8ePL8VIzmOuAzw531Fsgg9Q8Lw-_tybk",
    authDomain: "brothersshop05-b689e.firebaseapp.com",
    projectId: "brothersshop05-b689e",
    storageBucket: "brothersshop05-b689e.firebasestorage.app",
    messagingSenderId: "949800830612",
    appId: "1:949800830612:web:0e32fdadd826a380ba1681"
};

let firebaseReady = false;
let db = null;
let app = null;

console.log('firebase-config.js: Starting Firebase initialization...');

try {
    app = initializeApp(firebaseConfig);
    db = getFirestore(app);
    firebaseReady = true;
    console.log('Firebase initialized successfully, firebaseReady =', firebaseReady);
    try {
        enableIndexedDbPersistence(db).catch((err) => {
            if (err.code === 'failed-precondition') console.warn('Firebase persistence: Multiple tabs open');
            else if (err.code === 'unimplemented') console.warn('Firebase persistence: Browser not supported');
        });
    } catch (e) { console.warn('Firebase persistence not available:', e.message); }
} catch (error) {
    console.error('Firebase initialization failed:', error.message);
    firebaseReady = false;
    console.log('Firebase initialization failed, firebaseReady =', firebaseReady);
}

const productsCollection = db ? collection(db, 'products') : null;
const ordersCollection = db ? collection(db, 'orders') : null;
const settingsDoc = db ? doc(db, 'config', 'storeSettings') : null;
const wilayasDoc = db ? doc(db, 'config', 'wilayas') : null;
const wilayaPricesDoc = db ? doc(db, 'config', 'wilayaPrices') : null;

let localSettingsCache = {
    name: "Brothers Shop",
    phone: "0550000000",
    whatsapp: "213550000000",
    email: "contact@brothers-shop.dz",
    description: "Brothers Shop - أفضل متجر إلكتروني في الجزائر",
    address: "",
    facebook: "",
    instagram: "",
    tiktok: "",
    website: "",
    defaultDeliveryPrice: 600,
    deliveryTime: "2-5 أيام عمل",
    returnPolicy: ""
};

function safeOnSnapshot(ref, callback, errorCallback) {
    if (!ref || !firebaseReady) {
        console.warn('Firebase not available, using local data');
        if (errorCallback) errorCallback(new Error('Firebase not available'));
        return () => {};
    }
    return onSnapshot(ref, callback, (error) => {
        console.error('Firestore error:', error.message);
        if (errorCallback) errorCallback(error);
    });
}

function listenToProducts(callback) {
    if (!productsCollection) { callback([]); return () => {}; }
    const q = query(productsCollection, orderBy('createdAt', 'desc'));
    return safeOnSnapshot(q, (snapshot) => {
        const products = [];
        snapshot.forEach((doc) => { products.push({ id: doc.id, ...doc.data() }); });
        callback(products);
    }, () => callback([]));
}

async function addProductToFirebase(product) {
    if (!productsCollection) throw new Error('Firebase not available');
    const docRef = await addDoc(productsCollection, { ...product, createdAt: serverTimestamp() });
    return docRef.id;
}

async function updateProductInFirebase(productId, updates) {
    if (!db) throw new Error('Firebase not available');
    await updateDoc(doc(db, 'products', productId), { ...updates, updatedAt: serverTimestamp() });
}

async function deleteProductFromFirebase(productId) {
    if (!db) throw new Error('Firebase not available');
    await deleteDoc(doc(db, 'products', productId));
}

function listenToOrders(callback) {
    if (!ordersCollection) { callback([]); return () => {}; }
    const q = query(ordersCollection, orderBy('createdAt', 'desc'));
    return safeOnSnapshot(q, (snapshot) => {
        const orders = [];
        snapshot.forEach((doc) => { orders.push({ id: doc.id, ...doc.data() }); });
        callback(orders);
    }, () => callback([]));
}

async function addOrderToFirebase(order) {
    if (!ordersCollection) throw new Error('Firebase not available');
    const docRef = await addDoc(ordersCollection, { ...order, status: 'pending', createdAt: serverTimestamp() });
    return docRef.id;
}

async function updateOrderStatusInFirebase(orderId, status) {
    if (!db) throw new Error('Firebase not available');
    await updateDoc(doc(db, 'orders', orderId), { status: status, updatedAt: serverTimestamp() });
}

async function deleteOrderFromFirebase(orderId) {
    if (!db) throw new Error('Firebase not available');
    await deleteDoc(doc(db, 'orders', orderId));
}

function listenToSettings(callback) {
    if (!settingsDoc) { callback(localSettingsCache); return () => {}; }
    return safeOnSnapshot(settingsDoc, (docSnapshot) => {
        if (docSnapshot.exists()) {
            localSettingsCache = { ...localSettingsCache, ...docSnapshot.data() };
            callback(localSettingsCache);
        } else { callback(localSettingsCache); }
    }, () => callback(localSettingsCache));
}

async function updateSettingsInFirebase(settings) {
    if (!settingsDoc) throw new Error('Firebase not available');
    await setDoc(settingsDoc, { ...settings, updatedAt: serverTimestamp() }, { merge: true });
    localSettingsCache = { ...localSettingsCache, ...settings };
    return true;
}

function getStoreSettings() { return localSettingsCache; }

function listenToWilayas(callback) {
    if (!wilayasDoc) { callback(getDefaultWilayas()); return () => {}; }
    return safeOnSnapshot(wilayasDoc, (docSnapshot) => {
        if (docSnapshot.exists()) { callback(docSnapshot.data().data || getDefaultWilayas()); }
        else { callback(getDefaultWilayas()); }
    }, () => callback(getDefaultWilayas()));
}

async function updateWilayasInFirebase(wilayasData) {
    if (!wilayasDoc) throw new Error('Firebase not available');
    await setDoc(wilayasDoc, { data: wilayasData, updatedAt: serverTimestamp() }, { merge: true });
}

function listenToWilayaPrices(callback) {
    if (!wilayaPricesDoc) { callback({}); return () => {}; }
    return safeOnSnapshot(wilayaPricesDoc, (docSnapshot) => {
        if (docSnapshot.exists()) { callback(docSnapshot.data().prices || {}); }
        else { callback({}); }
    }, () => callback({}));
}

async function saveWilayaPricesToFirebase(prices) {
    if (!wilayaPricesDoc) throw new Error('Firebase not available');
    await setDoc(wilayaPricesDoc, { prices: prices, updatedAt: serverTimestamp() }, { merge: true });
}

function getDefaultWilayas() {
    return {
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
}

async function initializeDatabase() {
    if (!firebaseReady || !db) { console.warn('Firebase not available, skipping database initialization'); return; }
    try {
        const productsSnapshot = await getDocs(productsCollection);
        if (productsSnapshot.empty) {
            const defaultProducts = [
                { name: "Smart Watch Pro - ساعة ذكية احترافية", price: 12900, oldPrice: 18900, rating: 5,
                  shortDesc: "ساعة ذكية متعددة الوظائف مع تتبع اللياقة البدنية، قياس ضربات القلب، وإشعارات الهاتف.",
                  features: ["شاشة AMOLED 1.43 بوصة", "تتبع ضربات القلب 24/7", "مقاومة للماء IP68", "بطارية 14 يوم", "150+ وضع رياضي", "GPS مدمج"],
                  images: ["https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600"], active: true },
                { name: "سماعات لاسلكية TWS - جودة صوت عالية", price: 7500, oldPrice: 12000, rating: 4,
                  shortDesc: "سماعات لاسلكية TWS مع إلغاء الضوضاء النشط، صوت محيطي 360 درجة.",
                  features: ["إلغاء الضوضاء ANC", "صوت محيطي 360°", "بلوتوث 5.3", "عمر بطارية 30 ساعة", "مقاومة للعرق IPX5", "تحكم باللمس"],
                  images: ["https://images.unsplash.com/photo-1590658268037-6bf9f0e8f6d3?w=600"], active: true },
                { name: "كاميرا مراقبة ذكية - Full HD", price: 9800, oldPrice: 14500, rating: 5,
                  shortDesc: "كاميرا مراقبة منزلية ذكية بدقة Full HD مع رؤية ليلية وكشف حركة.",
                  features: ["دقة Full HD 1080p", "رؤية ليلية", "كشف حركة ذكي", "تنبيهات فورية", "تخزين سحابي", "محادثة ثنائية"],
                  images: ["https://images.unsplash.com/photo-1557324232-b8917d3c3dcb?w=600"], active: true },
                { name: "شاحن لاسلكي سريع - 15W", price: 3500, oldPrice: 5500, rating: 4,
                  shortDesc: "شاحن لاسلكي سريع بقدرة 15W مع تقنية Qi.",
                  features: ["شحن سريع 15W", "تقنية Qi", "مؤشر LED", "حماية من الحرارة", "تصميم أنيق", "متوافق مع iPhone و Android"],
                  images: ["https://images.unsplash.com/photo-1586816879360-004f5b0c51e3?w=600"], active: true }
            ];
            for (const product of defaultProducts) { await addDoc(productsCollection, { ...product, createdAt: serverTimestamp() }); }
        }
        const settingsSnapshot = await getDoc(settingsDoc);
        if (!settingsSnapshot.exists()) {
            await setDoc(settingsDoc, { name: "Brothers Shop", phone: "0550000000", whatsapp: "213550000000",
                email: "contact@brothers-shop.dz", description: "Brothers Shop - أفضل متجر إلكتروني في الجزائر", createdAt: serverTimestamp() });
        }
        const wilayasSnapshot = await getDoc(wilayasDoc);
        if (!wilayasSnapshot.exists()) { await setDoc(wilayasDoc, { data: getDefaultWilayas(), createdAt: serverTimestamp() }); }
    } catch (error) { console.warn('Init warning:', error.message); }
}

console.log('firebase-config.js: Exporting firebaseDB, firebaseReady =', firebaseReady);
window.firebaseDB = {
    db, firebaseReady,
    listenToProducts, addProductToFirebase, updateProductInFirebase, deleteProductFromFirebase,
    listenToOrders, addOrderToFirebase, updateOrderStatusInFirebase, deleteOrderFromFirebase,
    listenToSettings, updateSettingsInFirebase, getStoreSettings,
    listenToWilayas, updateWilayasInFirebase,
    listenToWilayaPrices, saveWilayaPricesToFirebase,
    initializeDatabase
};
