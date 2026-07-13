// Product Page JavaScript for Brothers Shop - Firestore Version
// Improved: Better error handling, Firebase fallback

let currentProduct = null;
let currentImageIndex = 0;

function getUrlParam(param) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(param);
}

function loadProduct() {
    const productId = getUrlParam('id');
    if (!productId) { window.location.href = 'index.html'; return; }
    if (productsData.length === 0) { setTimeout(loadProduct, 800); return; }
    currentProduct = getProductById(productId);
    if (!currentProduct) { console.warn('Product not found:', productId); return; }
    const settings = getStoreSettings();
    const storeName = settings.name || 'Brothers Shop';
    document.title = (currentProduct.name || 'منتج') + ' - ' + storeName;
    const breadcrumbProduct = document.getElementById('breadcrumbProduct');
    const productName = document.getElementById('productName');
    const productPrice = document.getElementById('productPrice');
    if (breadcrumbProduct) breadcrumbProduct.textContent = currentProduct.name || 'تفاصيل المنتج';
    if (productName) productName.textContent = currentProduct.name || '';
    if (productPrice) productPrice.textContent = formatPrice(currentProduct.price || 0);
    const oldPriceEl = document.getElementById('oldPrice');
    const discountBadge = document.getElementById('discountBadge');
    if (currentProduct.oldPrice && currentProduct.oldPrice > currentProduct.price) {
        if (oldPriceEl) { oldPriceEl.textContent = formatPrice(currentProduct.oldPrice); oldPriceEl.style.display = 'inline'; }
        const discount = Math.round((1 - currentProduct.price / currentProduct.oldPrice) * 100);
        if (discountBadge) { discountBadge.textContent = '-' + discount + '%'; discountBadge.style.display = 'inline'; }
    } else {
        if (oldPriceEl) oldPriceEl.style.display = 'none';
        if (discountBadge) discountBadge.style.display = 'none';
    }
    const productShortDesc = document.getElementById('productShortDesc');
    if (productShortDesc) productShortDesc.textContent = currentProduct.shortDesc || '';
    const featuresList = document.querySelector('#productFeatures ul');
    if (featuresList && currentProduct.features) featuresList.innerHTML = currentProduct.features.map(f => '<li>' + f + '</li>').join('');
    const productStars = document.getElementById('productStars');
    if (productStars && currentProduct.rating) productStars.textContent = '★'.repeat(currentProduct.rating) + '☆'.repeat(5 - currentProduct.rating);
    updateGallery();
    updateOrderForm();
    loadWilayas();
}

function updateGallery() {
    if (!currentProduct || !currentProduct.images) return;
    const mainImg = document.getElementById('mainImage');
    const thumbList = document.getElementById('thumbnailList');
    if (mainImg) { mainImg.src = currentProduct.images[currentImageIndex] || 'https://via.placeholder.com/600x400?text=No+Image'; mainImg.alt = currentProduct.name || ''; }
    if (thumbList) thumbList.innerHTML = currentProduct.images.map((img, index) => '<div class="thumbnail ' + (index === currentImageIndex ? 'active' : '') + '" onclick="setImage(' + index + ')"><img src="' + img + '" alt="صورة ' + (index + 1) + '" onerror="this.src=\'https://via.placeholder.com/150x150?text=No+Image\'"></div>').join('');
}

function setImage(index) { currentImageIndex = index; updateGallery(); }
function nextImage() { if (!currentProduct || !currentProduct.images || currentProduct.images.length === 0) return; currentImageIndex = (currentImageIndex + 1) % currentProduct.images.length; updateGallery(); }
function prevImage() { if (!currentProduct || !currentProduct.images || currentProduct.images.length === 0) return; currentImageIndex = (currentImageIndex - 1 + currentProduct.images.length) % currentProduct.images.length; updateGallery(); }

function updateOrderForm() {
    if (!currentProduct) return;
    const priceInput = document.getElementById('productPriceInput');
    const deliveryInput = document.getElementById('deliveryPrice');
    const totalInput = document.getElementById('totalPrice');
    const selectedImg = document.getElementById('selectedProductImg');
    const selectedName = document.getElementById('selectedProductName');
    const selectedPrice = document.getElementById('selectedProductPrice');
    if (priceInput) priceInput.value = formatPrice(currentProduct.price || 0);
    const wilayaSelect = document.getElementById('wilaya');
    let deliveryPrice = defaultDeliveryPrice;
    if (wilayaSelect && wilayaSelect.value) {
        deliveryPrice = getDeliveryPrice(wilayaSelect.value);
        if (currentProduct.deliveryPrices && currentProduct.deliveryPrices[wilayaSelect.value]) deliveryPrice = currentProduct.deliveryPrices[wilayaSelect.value];
    }
    if (deliveryInput) deliveryInput.value = formatPrice(deliveryPrice);
    if (totalInput) totalInput.value = formatPrice((currentProduct.price || 0) + deliveryPrice);
    const imageUrl = currentProduct.images && currentProduct.images.length > 0 ? currentProduct.images[0] : 'https://via.placeholder.com/150x150?text=No+Image';
    if (selectedImg) { selectedImg.src = imageUrl; selectedImg.onerror = function() { this.src = 'https://via.placeholder.com/150x150?text=No+Image'; }; }
    if (selectedName) selectedName.textContent = currentProduct.name || '';
    if (selectedPrice) selectedPrice.textContent = formatPrice(currentProduct.price || 0);
}

function loadWilayas() {
    const wilayaSelect = document.getElementById('wilaya');
    if (!wilayaSelect) return;
    const currentValue = wilayaSelect.value;
    wilayaSelect.innerHTML = '<option value="">اختر الولاية</option>';
    Object.keys(algeriaDataLive).forEach(key => {
        const wilaya = algeriaDataLive[key];
        if (wilaya) {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = key + ' - ' + wilaya.name;
            wilayaSelect.appendChild(option);
        }
    });
    if (currentValue && algeriaDataLive[currentValue]) wilayaSelect.value = currentValue;
    wilayaSelect.onchange = function() { loadCommunes(this.value); updateOrderForm(); };
}

function loadCommunes(wilayaId) {
    const communeSelect = document.getElementById('commune');
    if (!communeSelect) return;
    communeSelect.innerHTML = '<option value="">اختر البلدية</option>';
    communeSelect.disabled = true;
    if (!wilayaId || !algeriaDataLive[wilayaId]) return;
    const communes = algeriaDataLive[wilayaId].communes;
    if (communes && communes.length > 0) {
        communes.forEach(commune => { const option = document.createElement('option'); option.value = commune; option.textContent = commune; communeSelect.appendChild(option); });
        communeSelect.disabled = false;
    } else {
        communeSelect.innerHTML = '<option value="">لا توجد بلديات محددة - أدخل يدوياً</option>';
        communeSelect.disabled = false;
    }
}

async function handleOrderSubmit(e) {
    e.preventDefault();
    if (!currentProduct) { alert('خطأ: لم يتم تحميل بيانات المنتج'); return; }
    const formData = new FormData(e.target);
    const wilayaId = formData.get('wilaya');
    if (!wilayaId) { alert('يرجى اختيار الولاية'); return; }
    const wilayaName = algeriaDataLive[wilayaId]?.name || wilayaId;
    let deliveryPrice = defaultDeliveryPrice;
    if (currentProduct.deliveryPrices && currentProduct.deliveryPrices[wilayaId]) deliveryPrice = currentProduct.deliveryPrices[wilayaId];
    else deliveryPrice = getDeliveryPrice(wilayaId);
    const order = {
        firstName: formData.get('firstName') || '', lastName: formData.get('lastName') || '',
        phone: formData.get('phone') || '', wilaya: wilayaId, wilayaName: wilayaName,
        commune: formData.get('commune') || '', address: formData.get('address') || '',
        productId: currentProduct.id, productName: currentProduct.name,
        productPrice: currentProduct.price || 0, deliveryPrice: deliveryPrice,
        totalPrice: (currentProduct.price || 0) + deliveryPrice
    };
    try {
        let orderId;
        if (typeof firebaseDB !== 'undefined' && firebaseDB.firebaseReady && firebaseDB.addOrderToFirebase) {
            orderId = await firebaseDB.addOrderToFirebase(order);
        } else {
            orderId = 'BS' + Date.now().toString().slice(-6);
            order.id = orderId; order.status = 'pending'; order.createdAt = new Date();
            ordersData.unshift(order);
            localStorage.setItem('brothers_shop_orders', JSON.stringify(ordersData));
            window.dispatchEvent(new CustomEvent('ordersUpdated', { detail: ordersData }));
        }
        const modal = document.getElementById('successModal');
        const orderIdDisplay = document.getElementById('orderIdDisplay');
        if (orderIdDisplay) orderIdDisplay.textContent = orderId;
        if (modal) modal.classList.add('active');
        e.target.reset();
    } catch (error) { console.error('Error submitting order:', error); alert('حدث خطأ أثناء إرسال الطلب. يرجى المحاولة مرة أخرى.\n' + error.message); }
}

function updateProductPageSettings() {
    try {
        const settings = getStoreSettings();
        if (!settings || !settings.name) return;
        const logoText = document.querySelector('.logo span');
        if (logoText && settings.name) logoText.textContent = settings.name;
        const whatsappBtn = document.querySelector('.whatsapp-btn');
        if (whatsappBtn && settings.whatsapp) whatsappBtn.href = 'https://wa.me/' + settings.whatsapp;
        const whatsappInquiry = document.querySelector('.btn-whatsapp');
        if (whatsappInquiry && settings.whatsapp) whatsappInquiry.href = 'https://wa.me/' + settings.whatsapp;
        const modalWhatsapp = document.querySelector('#successModal .btn-whatsapp');
        if (modalWhatsapp && settings.whatsapp) modalWhatsapp.href = 'https://wa.me/' + settings.whatsapp;
        const footerBrand = document.querySelector('.footer-brand p');
        if (footerBrand && settings.name && settings.description) footerBrand.textContent = settings.name + ' - ' + settings.description;
        const footerBottom = document.querySelector('.footer-bottom p');
        if (footerBottom && settings.name) footerBottom.innerHTML = 'جميع الحقوق محفوظة &copy; ' + settings.name + ' 2026';
    } catch (error) { console.error('Error updating product page settings:', error); }
}

function toggleMenu() { const menu = document.getElementById('mobileMenu'); if (menu) menu.classList.toggle('active'); }

window.addEventListener('productsUpdated', function(e) { loadProduct(); });
window.addEventListener('settingsUpdated', function(e) { updateProductPageSettings(); });
window.addEventListener('wilayasUpdated', function(e) { loadWilayas(); });

document.addEventListener('DOMContentLoaded', function() {
    const initProduct = () => { loadProduct(); updateProductPageSettings(); };
    if (typeof firebaseDB !== 'undefined') initProduct();
    else setTimeout(initProduct, 1000);
    const orderForm = document.getElementById('orderFormElement');
    if (orderForm) orderForm.addEventListener('submit', handleOrderSubmit);
    // Retry after longer delays to ensure Firebase data is loaded
    setTimeout(function() { loadProduct(); updateProductPageSettings(); }, 2000);
    setTimeout(function() { loadProduct(); updateProductPageSettings(); }, 5000);
});
