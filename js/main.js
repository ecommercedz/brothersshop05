// Main JavaScript for Brothers Shop - Firestore Version
// Improved: Better Firebase handling, graceful degradation

function toggleMenu() {
    const menu = document.getElementById('mobileMenu');
    if (menu) menu.classList.toggle('active');
}

document.addEventListener('click', function(e) {
    const menu = document.getElementById('mobileMenu');
    const btn = document.querySelector('.mobile-menu-btn');
    if (menu && !menu.contains(e.target) && (!btn || !btn.contains(e.target))) {
        menu.classList.remove('active');
    }
});

function loadProducts() {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;
    const products = getActiveProducts();
    if (products.length === 0) {
        grid.innerHTML = '<div style="text-align: center; padding: 40px; color: #6c757d; grid-column: 1/-1;"><i class="fas fa-spinner fa-spin" style="font-size: 2rem; margin-bottom: 15px;"></i><p>جاري تحميل المنتجات...</p><p style="font-size: 0.85rem; margin-top: 10px;">إذا استمر التحميل، قد يكون هناك مشكلة في الاتصال</p></div>';
        return;
    }
    grid.innerHTML = products.map(product => {
        const discount = product.oldPrice ? Math.round((1 - product.price / product.oldPrice) * 100) : 0;
        const imageUrl = product.images && product.images.length > 0 ? product.images[0] : 'https://via.placeholder.com/600x400?text=No+Image';
        return '<div class="product-card" onclick="window.location.href=\'product.html?id=' + product.id + '\'"><div class="product-image"><img src="' + imageUrl + '" alt="' + (product.name || '') + '" loading="lazy" onerror="this.src=\'https://via.placeholder.com/600x400?text=No+Image\'"></div><div class="product-info"><h3>' + (product.name || 'بدون اسم') + '</h3><p>' + (product.shortDesc || '').substring(0, 80) + '...</p><div class="product-price-row"><span class="price">' + formatPrice(product.price || 0) + '</span>' + (product.oldPrice ? '<span class="old-price">' + formatPrice(product.oldPrice) + '</span>' : '') + '</div><a href="product.html?id=' + product.id + '" class="btn-order"><i class="fas fa-shopping-cart"></i> أطلب الآن</a></div></div>';
    }).join('');
}

function updatePageSettings() {
    try {
        const settings = getStoreSettings();
        if (!settings || !settings.name) return;
        if (settings.name && document.title.includes('Brothers Shop')) {
            document.title = document.title.replace('Brothers Shop', settings.name);
        }
        const metaDesc = document.querySelector('meta[name="description"]');
        if (metaDesc && settings.description) metaDesc.content = settings.description;
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle && settings.name) ogTitle.content = settings.name + ' - متجر إلكتروني في الجزائر';
        const ogDesc = document.querySelector('meta[property="og:description"]');
        if (ogDesc && settings.description) ogDesc.content = settings.description;
        const logoText = document.querySelector('.logo span');
        if (logoText && settings.name) logoText.textContent = settings.name;
        const whatsappBtn = document.querySelector('.whatsapp-btn');
        if (whatsappBtn && settings.whatsapp) whatsappBtn.href = 'https://wa.me/' + settings.whatsapp;
        const heroTitle = document.querySelector('.hero-content h1');
        if (heroTitle && settings.name) heroTitle.textContent = settings.name;
        const contactItems = document.querySelectorAll('.contact-item');
        contactItems.forEach(item => {
            const icon = item.querySelector('i');
            const valueEl = item.querySelector('p');
            if (icon && valueEl) {
                if (icon.classList.contains('fa-whatsapp') && settings.whatsapp) valueEl.textContent = '+' + settings.whatsapp;
                if (icon.classList.contains('fa-phone') && settings.phone) valueEl.textContent = settings.phone;
                if (icon.classList.contains('fa-envelope') && settings.email) valueEl.textContent = settings.email;
            }
        });
        const footerBrand = document.querySelector('.footer-brand p');
        if (footerBrand && settings.name && settings.description) footerBrand.textContent = settings.name + ' - ' + settings.description;
        const footerBottom = document.querySelector('.footer-bottom p');
        if (footerBottom && settings.name) footerBottom.innerHTML = 'جميع الحقوق محفوظة &copy; ' + settings.name + ' 2026';
    } catch (error) { console.error('Error updating page settings:', error); }
}

window.addEventListener('productsUpdated', function(e) { loadProducts(); });
window.addEventListener('settingsUpdated', function(e) { updatePageSettings(); });

document.addEventListener('DOMContentLoaded', function() {
    loadProducts();
    updatePageSettings();
    // Retry after longer delays to ensure Firebase has loaded and data is available
    setTimeout(function() { loadProducts(); updatePageSettings(); }, 2000);
    setTimeout(function() { loadProducts(); updatePageSettings(); }, 5000);
});
