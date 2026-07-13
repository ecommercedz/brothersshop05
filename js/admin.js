// Admin Dashboard JavaScript - Firestore Version

let ordersChart = null;
let wilayaChart = null;
let currentPage = 1;
const itemsPerPage = 10;

// ===== IMMEDIATE LOGIN CHECK =====
(function() {
    try {
        if (sessionStorage.getItem('brothers_shop_admin') !== 'true') {
            window.location.replace('login.html');
        }
    } catch (e) {}
})();

// ===== DOM READY =====
document.addEventListener('DOMContentLoaded', function() {
    var loginCheck = document.getElementById('loginCheck');
    var dashboardContent = document.getElementById('dashboardContent');

    if (loginCheck) loginCheck.style.display = 'none';
    if (dashboardContent) dashboardContent.style.display = 'block';

    var dateEl = document.getElementById('currentDate');
    if (dateEl) {
        try {
            dateEl.textContent = new Date().toLocaleDateString('ar-DZ', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        } catch (e) { dateEl.textContent = new Date().toLocaleDateString(); }
    }

    waitForFirebase(function() {
        loadDashboard();
        loadOrders();
        loadProductsAdmin();
        loadSettingsIntoForm();
    });

    setupForms();
});

function waitForFirebase(callback, attempts) {
    attempts = attempts || 0;
    if (typeof firebaseDB !== 'undefined' && firebaseDB.db) {
        callback();
    } else {
        if (attempts < 60) {
            setTimeout(function() { waitForFirebase(callback, attempts + 1); }, 500);
        } else {
            console.warn('Firebase not available, using local data');
            callback();
        }
    }
}

function logout() {
    try { sessionStorage.removeItem('brothers_shop_admin'); } catch (e) {}
    window.location.href = 'login.html';
}

function toggleSidebar() {
    var sidebar = document.getElementById('adminSidebar');
    if (sidebar) sidebar.classList.toggle('active');
}

function showSection(section) {
    document.querySelectorAll('.admin-section').forEach(function(s) { s.classList.remove('active'); });
    document.querySelectorAll('.sidebar-nav a').forEach(function(a) { a.classList.remove('active'); });

    var sectionMap = { 'dashboard': 'dashboardSection', 'orders': 'ordersSection', 'products': 'productsSection', 'settings': 'settingsSection' };
    var target = document.getElementById(sectionMap[section]);
    if (target) target.classList.add('active');

    var activeLink = document.querySelector('.sidebar-nav a[onclick*="' + section + '"]');
    if (activeLink) activeLink.classList.add('active');

    var sidebar = document.getElementById('adminSidebar');
    if (sidebar && window.innerWidth <= 768) sidebar.classList.remove('active');

    if (section === 'settings') loadSettingsIntoForm();
}

// ===== DASHBOARD =====
function loadDashboard() {
    try {
        var stats = getOrderStats();
        var el1 = document.getElementById('totalOrders');
        var el2 = document.getElementById('completedOrders');
        var el3 = document.getElementById('pendingOrders');
        var el4 = document.getElementById('totalRevenue');
        if (el1) el1.textContent = stats.total;
        if (el2) el2.textContent = stats.delivered;
        if (el3) el3.textContent = stats.pending;
        if (el4) el4.textContent = formatPrice(stats.revenue);
        loadCharts();
        loadRecentOrders();
    } catch (e) { console.error('Dashboard error:', e); }
}

function loadCharts() {
    try {
        var stats = getOrderStats();
        var ordersCtx = document.getElementById('ordersChart');
        if (ordersCtx) {
            if (ordersChart) ordersChart.destroy();
            ordersChart = new Chart(ordersCtx, {
                type: 'doughnut',
                data: {
                    labels: ['قيد الانتظار', 'تم التأكيد', 'تم الشحن', 'تم التوصيل', 'ملغى'],
                    datasets: [{ data: [stats.pending, stats.confirmed, stats.shipped, stats.delivered, stats.cancelled], backgroundColor: ['#ffc107', '#17a2b8', '#4facfe', '#28a745', '#dc3545'], borderWidth: 0 }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { family: 'Cairo' } } } } }
            });
        }

        var wilayaStats = getOrdersByWilaya();
        var wilayaCtx = document.getElementById('wilayaChart');
        if (wilayaCtx && Object.keys(wilayaStats).length > 0) {
            if (wilayaChart) wilayaChart.destroy();
            var labels = [], data = [];
            Object.keys(wilayaStats).forEach(function(k) {
                labels.push((algeriaDataLive[k] && algeriaDataLive[k].name) || k);
                data.push(wilayaStats[k]);
            });
            wilayaChart = new Chart(wilayaCtx, {
                type: 'bar',
                data: { labels: labels, datasets: [{ label: 'عدد الطلبات', data: data, backgroundColor: '#c9a84c', borderRadius: 5 }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { ticks: { font: { family: 'Cairo' } } } } }
            });
        }
    } catch (e) { console.error('Charts error:', e); }
}

function loadRecentOrders() {
    var tbody = document.getElementById('recentOrdersTable');
    if (!tbody) return;
    var recent = ordersData.slice(0, 5);
    if (recent.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:30px;color:#6c757d;">لا توجد طلبات بعد</td></tr>';
        return;
    }
    tbody.innerHTML = recent.map(function(order) {
        var date = order.date ? new Date(order.date).toLocaleDateString('ar-DZ') : (order.createdAt && order.createdAt.toDate ? new Date(order.createdAt.toDate()).toLocaleDateString('ar-DZ') : new Date().toLocaleDateString('ar-DZ'));
        var wilayaName = (algeriaDataLive[order.wilaya] && algeriaDataLive[order.wilaya].name) || order.wilaya || '';
        return '<tr><td><strong>' + (order.id || '') + '</strong></td><td>' + (order.firstName || '') + ' ' + (order.lastName || '') + '</td><td>' + (order.productName || '') + '</td><td>' + wilayaName + '</td><td>' + formatPrice(order.totalPrice || 0) + '</td><td>' + date + '</td><td><span class="status-badge status-' + (order.status || 'pending') + '">' + getStatusLabel(order.status) + '</span></td></tr>';
    }).join('');
}

// ===== ORDERS =====
function loadOrders() {
    var tbody = document.getElementById('ordersTableBody');
    if (!tbody) return;
    var filterEl = document.getElementById('orderFilter');
    var searchEl = document.getElementById('orderSearch');
    var filter = filterEl ? filterEl.value : 'all';
    var search = searchEl ? searchEl.value.toLowerCase() : '';
    var filtered = ordersData.slice();
    if (filter !== 'all') filtered = filtered.filter(function(o) { return o.status === filter; });
    if (search) filtered = filtered.filter(function(o) { return (o.firstName && o.firstName.toLowerCase().includes(search)) || (o.lastName && o.lastName.toLowerCase().includes(search)) || (o.phone && o.phone.includes(search)) || (o.id && o.id.toLowerCase().includes(search)); });
    var totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
    var start = (currentPage - 1) * itemsPerPage;
    var paginated = filtered.slice(start, start + itemsPerPage);
    if (paginated.length === 0) {
        tbody.innerHTML = '<tr><td colspan="13" style="text-align:center;padding:30px;color:#6c757d;">لا توجد طلبات</td></tr>';
        updatePagination(totalPages); return;
    }
    tbody.innerHTML = paginated.map(function(order) {
        var date = order.date ? new Date(order.date).toLocaleDateString('ar-DZ') : (order.createdAt && order.createdAt.toDate ? new Date(order.createdAt.toDate()).toLocaleDateString('ar-DZ') : new Date().toLocaleDateString('ar-DZ'));
        var wilayaName = (algeriaDataLive[order.wilaya] && algeriaDataLive[order.wilaya].name) || order.wilaya || '';
        return '<tr><td><input type="checkbox" class="order-checkbox" value="' + (order.id || '') + '"></td><td><strong>' + (order.id || '') + '</strong></td><td>' + (order.firstName || '') + ' ' + (order.lastName || '') + '</td><td>' + (order.phone || '') + '</td><td>' + wilayaName + '</td><td>' + (order.commune || '') + '</td><td>' + (order.productName || '') + '</td><td>' + formatPrice(order.productPrice || 0) + '</td><td>' + formatPrice(order.deliveryPrice || 0) + '</td><td><strong>' + formatPrice(order.totalPrice || 0) + '</strong></td><td>' + date + '</td><td><span class="status-badge status-' + (order.status || 'pending') + '">' + getStatusLabel(order.status) + '</span></td><td><button class="btn-status" onclick="changeStatus(\'' + (order.id || '') + '\')">تغيير</button><button class="btn-delete" onclick="deleteOrderAdmin(\'' + (order.id || '') + '\')">حذف</button></td></tr>';
    }).join('');
    updatePagination(totalPages);
}

function updatePagination(totalPages) {
    var pagination = document.getElementById('ordersPagination');
    if (!pagination) return;
    var html = '';
    for (var i = 1; i <= totalPages; i++) html += '<button class="' + (i === currentPage ? 'active' : '') + '" onclick="goToPage(' + i + ')">' + i + '</button>';
    pagination.innerHTML = html;
}

function goToPage(page) { currentPage = page; loadOrders(); }
function filterOrders() { currentPage = 1; loadOrders(); }
function searchOrders() { currentPage = 1; loadOrders(); }

function toggleSelectAll() {
    var checkboxes = document.querySelectorAll('.order-checkbox');
    var selectAll = document.getElementById('selectAll');
    if (selectAll) checkboxes.forEach(function(cb) { cb.checked = selectAll.checked; });
}

async function changeStatus(orderId) {
    if (!orderId) return;
    var statuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    var order = ordersData.find(function(o) { return o.id === orderId; });
    if (!order) return;
    var nextStatus = statuses[(statuses.indexOf(order.status || 'pending') + 1) % statuses.length];
    try {
        if (typeof firebaseDB !== 'undefined' && firebaseDB.updateOrderStatusInFirebase) {
            await firebaseDB.updateOrderStatusInFirebase(orderId, nextStatus);
        } else { order.status = nextStatus; window.dispatchEvent(new CustomEvent('ordersUpdated')); }
        loadOrders(); loadDashboard();
    } catch (e) { alert('خطأ: ' + e.message); }
}

async function deleteOrderAdmin(orderId) {
    if (!orderId || !confirm('هل أنت متأكد من حذف هذا الطلب؟')) return;
    try {
        if (typeof firebaseDB !== 'undefined' && firebaseDB.deleteOrderFromFirebase) {
            await firebaseDB.deleteOrderFromFirebase(orderId);
        } else {
            var idx = ordersData.findIndex(function(o) { return o.id === orderId; });
            if (idx > -1) { ordersData.splice(idx, 1); window.dispatchEvent(new CustomEvent('ordersUpdated')); }
        }
        loadOrders(); loadDashboard();
    } catch (e) { alert('خطأ: ' + e.message); }
}

function exportOrders() {
    try {
        var csv = exportOrdersToCSV();
        var blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'orders_' + new Date().toISOString().slice(0, 10) + '.csv';
        link.click();
    } catch (e) { alert('خطأ في التصدير'); }
}

// ===== PRODUCTS =====
function loadProductsAdmin() {
    var grid = document.getElementById('productsAdminGrid');
    if (!grid) return;
    if (productsData.length === 0) { grid.innerHTML = '<div style="text-align:center;padding:40px;color:#6c757d;grid-column:1/-1;">لا توجد منتجات</div>'; return; }
    grid.innerHTML = productsData.map(function(product) {
        var img = product.images && product.images.length > 0 ? product.images[0] : 'https://via.placeholder.com/600x400?text=No+Image';
        var active = product.active !== false;
        return '<div class="product-admin-card"><img src="' + img + '" alt="' + (product.name || '') + '" onerror="this.src=\'https://via.placeholder.com/600x400?text=No+Image\'"><div class="product-admin-info"><h4>' + (product.name || 'بدون اسم') + '</h4><p>' + formatPrice(product.price || 0) + '</p><span class="status-badge ' + (active ? 'status-delivered' : 'status-cancelled') + '">' + (active ? 'نشط' : 'معطل') + '</span></div><div class="product-admin-actions"><button class="btn-edit" onclick="editProduct(\'' + (product.id || '') + '\')">تعديل</button><button class="btn-delete" onclick="deleteProductAdmin(\'' + (product.id || '') + '\')">حذف</button></div></div>';
    }).join('');
}

function openProductModal() {
    var modalTitle = document.getElementById('productModalTitle');
    var productForm = document.getElementById('productForm');
    var productId = document.getElementById('productId');
    var modal = document.getElementById('productModal');
    if (modalTitle) modalTitle.textContent = 'إضافة منتج جديد';
    if (productForm) productForm.reset();
    if (productId) productId.value = '';
    if (modal) modal.classList.add('active');
}

function editProduct(id) {
    if (!id) return;
    var product = getProductById(id);
    if (!product) return;
    var fields = { 'productModalTitle': 'تعديل المنتج', 'productId': product.id, 'prodName': product.name, 'prodPrice': product.price, 'prodOldPrice': product.oldPrice, 'prodRating': product.rating, 'prodShortDesc': product.shortDesc, 'prodFeatures': product.features ? product.features.join('\n') : '', 'prodImages': product.images ? product.images.join('\n') : '' };
    Object.keys(fields).forEach(function(key) { var el = document.getElementById(key); if (el) el.value = fields[key] || ''; });
    var prodActive = document.getElementById('prodActive');
    if (prodActive) prodActive.checked = product.active !== false;
    var modal = document.getElementById('productModal');
    if (modal) modal.classList.add('active');
}

function closeProductModal() {
    var modal = document.getElementById('productModal');
    if (modal) modal.classList.remove('active');
}

async function deleteProductAdmin(id) {
    if (!id || !confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
    try {
        if (typeof firebaseDB !== 'undefined' && firebaseDB.deleteProductFromFirebase) {
            await firebaseDB.deleteProductFromFirebase(id);
        } else {
            var idx = productsData.findIndex(function(p) { return p.id === id; });
            if (idx > -1) { productsData.splice(idx, 1); window.dispatchEvent(new CustomEvent('productsUpdated')); }
        }
        loadProductsAdmin(); loadDashboard();
    } catch (e) { alert('خطأ: ' + e.message); }
}

// ===== SETTINGS =====
function loadSettingsIntoForm() {
    try {
        var settings = getStoreSettings();
        if (!settings) return;
        ['storeName', 'storePhone', 'storeWhatsApp', 'storeEmail', 'storeDescription', 'storeAddress', 'storeFacebook', 'storeInstagram', 'storeTiktok', 'storeWebsite'].forEach(function(id) {
            var el = document.getElementById(id);
            var key = id.replace('store', '').toLowerCase();
            if (el && settings[key] !== undefined) el.value = settings[key];
        });
        var defPrice = document.getElementById('defaultDeliveryPrice');
        if (defPrice) defPrice.value = settings.defaultDeliveryPrice || 600;
        var delTime = document.getElementById('deliveryTime');
        if (delTime) delTime.value = settings.deliveryTime || '';
        var retPol = document.getElementById('returnPolicy');
        if (retPol) retPol.value = settings.returnPolicy || '';
        loadWilayaDeliveryPrices();
    } catch (e) { console.error('Settings load error:', e); }
}

function loadWilayaDeliveryPrices() {
    var container = document.getElementById('wilayaDeliveryPrices');
    if (!container) return;
    var html = '<div class="wilayas-list">';
    Object.keys(algeriaDataLive).forEach(function(key) {
        var wilaya = algeriaDataLive[key];
        var price = wilayaPricesLive[key] || (wilaya && wilaya.deliveryPrice) || defaultDeliveryPrices[key] || defaultDeliveryPrice;
        html += '<div class="wilaya-item"><div class="wilaya-item-info"><h4>' + key + ' - ' + (wilaya ? wilaya.name : '') + '</h4></div><div class="wilaya-item-actions"><input type="number" class="wilaya-price-input" data-wilaya="' + key + '" value="' + price + '" min="0" style="width:100px;padding:8px;border:2px solid #e9ecef;border-radius:8px;font-family:Cairo;"> <span style="color:#6c757d;">دج</span></div></div>';
    });
    html += '</div>';
    container.innerHTML = html;
}

function saveWilayaPrices() {
    var inputs = document.querySelectorAll('.wilaya-price-input');
    var prices = {};
    inputs.forEach(function(input) {
        var wid = input.getAttribute('data-wilaya');
        prices[wid] = parseInt(input.value) || 600;
    });
    var statusDiv = document.getElementById('wilayaSaveStatus');
    if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...'; statusDiv.style.color = '#17a2b8'; }
    if (typeof firebaseDB !== 'undefined' && firebaseDB.saveWilayaPricesToFirebase) {
        firebaseDB.saveWilayaPricesToFirebase(prices).then(function() {
            wilayaPricesLive = prices;
            if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-check-circle"></i> تم الحفظ!'; statusDiv.style.color = '#28a745'; }
            setTimeout(function() { if (statusDiv) statusDiv.innerHTML = ''; }, 3000);
        }).catch(function(e) {
            if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-exclamation-triangle"></i> محلي فقط: ' + e.message; statusDiv.style.color = '#ffc107'; }
        });
    } else {
        wilayaPricesLive = prices;
        if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-exclamation-triangle"></i> تم الحفظ محلياً فقط'; statusDiv.style.color = '#ffc107'; }
    }
}

// ===== FORMS =====
function setupForms() {
    var productForm = document.getElementById('productForm');
    if (productForm) {
        productForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            var id = document.getElementById('productId');
            var name = document.getElementById('prodName');
            var price = document.getElementById('prodPrice');
            var oldPrice = document.getElementById('prodOldPrice');
            var rating = document.getElementById('prodRating');
            var shortDesc = document.getElementById('prodShortDesc');
            var features = document.getElementById('prodFeatures');
            var images = document.getElementById('prodImages');
            var active = document.getElementById('prodActive');
            var product = {
                name: name ? name.value : '',
                price: price ? parseInt(price.value || 0) : 0,
                oldPrice: oldPrice ? (parseInt(oldPrice.value || 0) || null) : null,
                rating: rating ? (parseInt(rating.value || 5)) : 5,
                shortDesc: shortDesc ? shortDesc.value : '',
                features: features ? features.value.split('\n').filter(function(f) { return f.trim(); }) : [],
                images: images ? images.value.split('\n').filter(function(i) { return i.trim(); }) : [],
                active: active ? active.checked !== false : true
            };
            if (!product.name || !product.price || !product.shortDesc) { alert('يرجى ملء الحقول المطلوبة'); return; }
            try {
                if (id && id.value) {
                    if (typeof firebaseDB !== 'undefined' && firebaseDB.updateProductInFirebase) await firebaseDB.updateProductInFirebase(id.value, product);
                    else { var ex = getProductById(id.value); if (ex) Object.assign(ex, product); window.dispatchEvent(new CustomEvent('productsUpdated')); }
                } else {
                    if (typeof firebaseDB !== 'undefined' && firebaseDB.addProductToFirebase) await firebaseDB.addProductToFirebase(product);
                    else { product.id = 'prod_' + Date.now(); productsData.push(product); window.dispatchEvent(new CustomEvent('productsUpdated')); }
                }
                closeProductModal(); loadProductsAdmin(); loadDashboard(); localStorage.setItem('brothers_shop_products', JSON.stringify(productsData));
            } catch (e) { alert('خطأ: ' + e.message); }
        });
    }

    var settingsForm = document.getElementById('storeSettingsForm');
    if (settingsForm) {
        settingsForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            var statusDiv = document.getElementById('settingsSaveStatus');
            if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...'; statusDiv.style.color = '#17a2b8'; }
            var settings = {
                name: document.getElementById('storeName') ? document.getElementById('storeName').value : 'Brothers Shop',
                phone: document.getElementById('storePhone') ? document.getElementById('storePhone').value : '0550000000',
                whatsapp: document.getElementById('storeWhatsApp') ? document.getElementById('storeWhatsApp').value : '213550000000',
                email: document.getElementById('storeEmail') ? document.getElementById('storeEmail').value : 'contact@brothers-shop.dz',
                description: document.getElementById('storeDescription') ? document.getElementById('storeDescription').value : '',
                address: document.getElementById('storeAddress') ? document.getElementById('storeAddress').value : '',
                facebook: document.getElementById('storeFacebook') ? document.getElementById('storeFacebook').value : '',
                instagram: document.getElementById('storeInstagram') ? document.getElementById('storeInstagram').value : '',
                tiktok: document.getElementById('storeTiktok') ? document.getElementById('storeTiktok').value : '',
                website: document.getElementById('storeWebsite') ? document.getElementById('storeWebsite').value : ''
            };
            try {
                if (typeof firebaseDB !== 'undefined' && firebaseDB.updateSettingsInFirebase) {
                    await firebaseDB.updateSettingsInFirebase(settings);
                    storeSettings = Object.assign({}, storeSettings, settings);
                    localStorage.setItem('brothers_shop_settings', JSON.stringify(storeSettings));
                    if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-check-circle"></i> تم الحفظ في Firestore!'; statusDiv.style.color = '#28a745'; }
                } else {
                    storeSettings = Object.assign({}, storeSettings, settings);
                    localStorage.setItem('brothers_shop_settings', JSON.stringify(storeSettings));
                    if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-exclamation-triangle"></i> محلي فقط'; statusDiv.style.color = '#ffc107'; }
                }
                setTimeout(function() { if (statusDiv) statusDiv.innerHTML = ''; }, 3000);
            } catch (e) {
                if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-times-circle"></i> خطأ: ' + e.message; statusDiv.style.color = '#dc3545'; }
            }
        });
    }

    var deliveryForm = document.getElementById('deliverySettingsForm');
    if (deliveryForm) {
        deliveryForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            var statusDiv = document.getElementById('deliverySaveStatus');
            if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...'; statusDiv.style.color = '#17a2b8'; }
            var settings = {
                defaultDeliveryPrice: parseInt(document.getElementById('defaultDeliveryPrice') ? document.getElementById('defaultDeliveryPrice').value : '600') || 600,
                deliveryTime: document.getElementById('deliveryTime') ? document.getElementById('deliveryTime').value : '',
                returnPolicy: document.getElementById('returnPolicy') ? document.getElementById('returnPolicy').value : ''
            };
            try {
                if (typeof firebaseDB !== 'undefined' && firebaseDB.updateSettingsInFirebase) {
                    await firebaseDB.updateSettingsInFirebase(settings);
                    storeSettings = Object.assign({}, storeSettings, settings);
                    localStorage.setItem('brothers_shop_settings', JSON.stringify(storeSettings));
                    if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-check-circle"></i> تم الحفظ!'; statusDiv.style.color = '#28a745'; }
                } else {
                    storeSettings = Object.assign({}, storeSettings, settings);
                    localStorage.setItem('brothers_shop_settings', JSON.stringify(storeSettings));
                    if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-exclamation-triangle"></i> محلي فقط'; statusDiv.style.color = '#ffc107'; }
                }
                setTimeout(function() { if (statusDiv) statusDiv.innerHTML = ''; }, 3000);
            } catch (e) {
                if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-times-circle"></i> خطأ: ' + e.message; statusDiv.style.color = '#dc3545'; }
            }
        });
    }

    var passwordForm = document.getElementById('passwordForm');
    if (passwordForm) {
        passwordForm.addEventListener('submit', function(e) {
            e.preventDefault();
            var statusDiv = document.getElementById('passwordSaveStatus');
            var current = document.getElementById('currentPassword');
            var newPass = document.getElementById('newPassword');
            var confirm = document.getElementById('confirmPassword');
            if (!current || !newPass || !confirm) return;
            if (current.value !== adminCredentials.password) { if (statusDiv) { statusDiv.innerHTML = 'كلمة المرور الحالية غير صحيحة!'; statusDiv.style.color = '#dc3545'; } return; }
            if (newPass.value !== confirm.value) { if (statusDiv) { statusDiv.innerHTML = 'كلمتا المرور غير متطابقتين!'; statusDiv.style.color = '#dc3545'; } return; }
            if (newPass.value.length < 6) { if (statusDiv) { statusDiv.innerHTML = '6 أحرف على الأقل!'; statusDiv.style.color = '#dc3545'; } return; }
            adminCredentials.password = newPass.value;
            if (statusDiv) { statusDiv.innerHTML = '<i class="fas fa-check-circle"></i> تم التغيير!'; statusDiv.style.color = '#28a745'; }
            passwordForm.reset();
            setTimeout(function() { if (statusDiv) statusDiv.innerHTML = ''; }, 3000);
        });
    }
}

// ===== EVENTS =====
window.addEventListener('ordersUpdated', function() { loadOrders(); loadDashboard(); loadRecentOrders(); });
window.addEventListener('productsUpdated', function() { loadProductsAdmin(); loadDashboard(); });
window.addEventListener('settingsUpdated', function() { loadSettingsIntoForm(); });
window.addEventListener('wilayasUpdated', function() { loadWilayaDeliveryPrices(); });
window.addEventListener('wilayaPricesUpdated', function() { loadWilayaDeliveryPrices(); });

document.addEventListener('click', function(e) {
    if (e.target.classList.contains('modal')) e.target.classList.remove('active');
});
