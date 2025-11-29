// Customer App Logic

// State Management
const state = {
  currentUser: null,
  cart: {},
  orders: [],
  restaurants: [],
  currentLocation: null,
  activeOrderTracking: null
};

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  setupEventListeners();
});

// ========================================
// AUTHENTICATION
// ========================================

function initAuth() {
  auth.onAuthStateChanged(async (user) => {
    if (user) {
      state.currentUser = user;
      await loadUserData();
      showScreen('main-screen');
      initMainApp();
    } else {
      showScreen('auth-screen');
      setupPhoneAuth();
    }
  });
}

function setupPhoneAuth() {
  window.recaptchaVerifier = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
    'size': 'normal',
    'callback': (response) => {
      console.log('reCAPTCHA solved');
    }
  });
  
  window.recaptchaVerifier.render();
}

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(screen => {
    screen.classList.remove('active');
  });
  document.getElementById(screenId).classList.add('active');
}

// Event Listeners for Auth
function setupEventListeners() {
  // Auth Tabs
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      const tabName = e.target.dataset.tab;
      switchAuthTab(tabName);
    });
  });
  
  // Send OTP
  document.getElementById('send-otp-btn')?.addEventListener('click', sendOTP);
  
  // Verify OTP
  document.getElementById('verify-otp-btn')?.addEventListener('click', verifyOTP);
  
  // Google Login
  document.getElementById('google-login-btn')?.addEventListener('click', googleLogin);
  
  // Navigation
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      const page = e.currentTarget.dataset.page;
      navigateToPage(page);
    });
  });
  
  // Search
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', utils.debounce((e) => {
      searchRestaurants(e.target.value);
    }, 300));
  }
  
  // Mood Filters
  document.querySelectorAll('.mood-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      filterByMood(e.target.dataset.mood);
    });
  });
  
  // Cart Button
  document.getElementById('cart-btn')?.addEventListener('click', openCart);
  
  // Modal Closes
  document.getElementById('close-restaurant-modal')?.addEventListener('click', () => {
    closeModal('restaurant-modal');
  });
  
  document.getElementById('close-cart-modal')?.addEventListener('click', () => {
    closeModal('cart-modal');
  });
  
  document.getElementById('close-tracking-modal')?.addEventListener('click', () => {
    closeModal('tracking-modal');
  });
  
  // Checkout
  document.getElementById('checkout-btn')?.addEventListener('click', proceedToCheckout);
}

function switchAuthTab(tabName) {
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.classList.remove('active');
  });
  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
  
  document.querySelectorAll('.auth-panel').forEach(panel => {
    panel.classList.remove('active');
  });
  document.getElementById(`${tabName}-auth`).classList.add('active');
}

async function sendOTP() {
  const phoneNumber = document.getElementById('phone-number').value;
  
  if (phoneNumber.length !== 10) {
    utils.showToast('Please enter a valid 10-digit phone number', 'error');
    return;
  }
  
  const fullPhoneNumber = '+91' + phoneNumber;
  
  try {
    utils.showLoader(true);
    window.confirmationResult = await auth.signInWithPhoneNumber(fullPhoneNumber, window.recaptchaVerifier);
    utils.showLoader(false);
    utils.showToast('OTP sent successfully!', 'success');
    document.getElementById('otp-section').classList.remove('hidden');
  } catch (error) {
    utils.showLoader(false);
    utils.showToast('Error sending OTP: ' + error.message, 'error');
    console.error(error);
  }
}

async function verifyOTP() {
  const otpCode = document.getElementById('otp-code').value;
  
  if (otpCode.length !== 6) {
    utils.showToast('Please enter a valid 6-digit OTP', 'error');
    return;
  }
  
  try {
    utils.showLoader(true);
    const result = await window.confirmationResult.confirm(otpCode);
    const user = result.user;
    
    // Create user document if new
    await createUserDocument(user, 'customer');
    
    utils.showLoader(false);
    utils.showToast('Login successful!', 'success');
  } catch (error) {
    utils.showLoader(false);
    utils.showToast('Invalid OTP. Please try again.', 'error');
    console.error(error);
  }
}

async function googleLogin() {
  const provider = new firebase.auth.GoogleAuthProvider();
  
  try {
    utils.showLoader(true);
    const result = await auth.signInWithPopup(provider);
    const user = result.user;
    
    // Create user document if new
    await createUserDocument(user, 'customer');
    
    utils.showLoader(false);
    utils.showToast('Login successful!', 'success');
  } catch (error) {
    utils.showLoader(false);
    utils.showToast('Google login failed: ' + error.message, 'error');
    console.error(error);
  }
}

async function createUserDocument(user, role) {
  const userRef = collections.users.doc(user.uid);
  const userDoc = await userRef.get();
  
  if (!userDoc.exists) {
    await userRef.set({
      uid: user.uid,
      email: user.email,
      phoneNumber: user.phoneNumber,
      displayName: user.displayName || 'Food Lover',
      photoURL: user.photoURL || '',
      role: role,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      addresses: [],
      favoriteRestaurants: []
    });
  }
}

async function loadUserData() {
  const userDoc = await collections.users.doc(state.currentUser.uid).get();
  if (userDoc.exists) {
    state.currentUser = { ...state.currentUser, ...userDoc.data() };
  }
}

// ========================================
// MAIN APP INITIALIZATION
// ========================================

function initMainApp() {
  displayGreeting();
  getCurrentLocation();
  loadRestaurants();
  loadStories();
  loadCategories();
  listenToActiveOrders();
  utils.requestNotificationPermission();
}

function displayGreeting() {
  const greeting = utils.getGreeting();
  document.getElementById('greeting-text').innerHTML = `${greeting.emoji} ${greeting.text}, ${state.currentUser.displayName?.split(' ')[0] || 'Friend'}!`;
  document.getElementById('greeting-suggestion').textContent = greeting.suggestion;
}

function getCurrentLocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        state.currentLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        reverseGeocode(state.currentLocation);
      },
      (error) => {
        console.error('Location error:', error);
        document.getElementById('user-location').textContent = 'Location not available';
      }
    );
  }
}

async function reverseGeocode(location) {
  // In production, use Google Maps Geocoding API
  // For now, show coordinates
  document.getElementById('user-location').textContent = `${location.latitude.toFixed(2)}, ${location.longitude.toFixed(2)}`;
}

// ========================================
// LOAD DATA
// ========================================

async function loadRestaurants() {
  const container = document.getElementById('restaurants-grid');
  container.innerHTML = utils.skeletonLoader(6);
  
  try {
    const snapshot = await collections.restaurants
      .where('isActive', '==', true)
      .orderBy('rating', 'desc')
      .limit(20)
      .get();
    
    state.restaurants = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    displayRestaurants(state.restaurants);
  } catch (error) {
    console.error('Error loading restaurants:', error);
    container.innerHTML = '<p>Error loading restaurants. Please try again.</p>';
  }
}

function displayRestaurants(restaurants) {
  const container = document.getElementById('restaurants-grid');
  
  if (restaurants.length === 0) {
    container.innerHTML = '<p>No restaurants found.</p>';
    return;
  }
  
  container.innerHTML = restaurants.map(restaurant => `
    <div class="restaurant-card" data-id="${restaurant.id}">
      <div class="restaurant-image-container">
        <img src="${restaurant.imageUrl || 'https://via.placeholder.com/300x180?text=Restaurant'}" 
             alt="${restaurant.name}" 
             class="restaurant-image">
        <div class="restaurant-badge">
          ⭐ ${restaurant.rating.toFixed(1)}
        </div>
        ${restaurant.offer ? `<div class="offer-badge">${restaurant.offer}</div>` : ''}
      </div>
      <div class="restaurant-info">
        <h3 class="restaurant-name">${restaurant.name}</h3>
        <p class="restaurant-cuisine">${restaurant.cuisine.join(', ')}</p>
        <div class="restaurant-meta">
          <span class="meta-item rating">⭐ ${restaurant.rating.toFixed(1)}</span>
          <span class="meta-item">⏱️ ${restaurant.deliveryTime} mins</span>
          <span class="meta-item">💰 ₹${restaurant.costForTwo} for two</span>
        </div>
      </div>
    </div>
  `).join('');
  
  // Add click listeners
  document.querySelectorAll('.restaurant-card').forEach(card => {
    card.addEventListener('click', () => {
      const restaurantId = card.dataset.id;
      openRestaurant(restaurantId);
    });
  });
}

async function loadStories() {
  const container = document.getElementById('stories-container');
  
  // Mock stories data (in production, fetch from Firestore)
  const stories = [
    { id: 1, name: 'Pizza Deals', image: 'https://via.placeholder.com/120?text=🍕' },
    { id: 2, name: 'Burger Fest', image: 'https://via.placeholder.com/120?text=🍔' },
    { id: 3, name: 'Sushi Special', image: 'https://via.placeholder.com/120?text=🍣' },
    { id: 4, name: 'Dessert Time', image: 'https://via.placeholder.com/120?text=🍰' },
    { id: 5, name: 'Healthy Bowls', image: 'https://via.placeholder.com/120?text=🥗' }
  ];
  
  container.innerHTML = stories.map(story => `
    <div class="story-item">
      <div class="story-ring">
        <img src="${story.image}" alt="${story.name}" class="story-image">
      </div>
      <div class="story-label">${story.name}</div>
    </div>
  `).join('');
}

async function loadCategories() {
  const container = document.getElementById('categories-scroll');
  
  const categories = [
    { id: 1, name: 'Pizza', icon: '🍕' },
    { id: 2, name: 'Burger', icon: '🍔' },
    { id: 3, name: 'Sushi', icon: '🍣' },
    { id: 4, name: 'Pasta', icon: '🍝' },
    { id: 5, name: 'Salad', icon: '🥗' },
    { id: 6, name: 'Dessert', icon: '🍰' },
    { id: 7, name: 'Coffee', icon: '☕' },
    { id: 8, name: 'Juice', icon: '🧃' }
  ];
  
  container.innerHTML = categories.map(category => `
    <div class="category-item" data-category="${category.name.toLowerCase()}">
      <div class="category-icon">${category.icon}</div>
      <div class="category-label">${category.name}</div>
    </div>
  `).join('');
  
  document.querySelectorAll('.category-item').forEach(item => {
    item.addEventListener('click', () => {
      const category = item.dataset.category;
      filterByCategory(category);
    });
  });
}

// ========================================
// RESTAURANT DETAIL
// ========================================

async function openRestaurant(restaurantId) {
  const restaurant = state.restaurants.find(r => r.id === restaurantId);
  if (!restaurant) return;
  
  const modal = document.getElementById('restaurant-modal');
  const header = document.getElementById('restaurant-header');
  const menuContainer = document.getElementById('menu-container');
  
  // Display restaurant header
  header.innerHTML = `
    <h2>${restaurant.name}</h2>
    <p>${restaurant.cuisine.join(', ')}</p>
    <div class="restaurant-meta" style="color: white; margin-top: 12px;">
      <span class="meta-item">⭐ ${restaurant.rating.toFixed(1)}</span>
      <span class="meta-item">⏱️ ${restaurant.deliveryTime} mins</span>
      <span class="meta-item">💰 ₹${restaurant.costForTwo} for two</span>
    </div>
  `;
  
  // Load menu items
  menuContainer.innerHTML = utils.skeletonLoader(5);
  
  try {
    const menuSnapshot = await collections.menuItems
      .where('restaurantId', '==', restaurantId)
      .where('available', '==', true)
      .get();
    
    const menuItems = menuSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    // Group by category
    const groupedMenu = menuItems.reduce((acc, item) => {
      const category = item.category || 'Other';
      if (!acc[category]) acc[category] = [];
      acc[category].push(item);
      return acc;
    }, {});
    
    menuContainer.innerHTML = Object.entries(groupedMenu).map(([category, items]) => `
      <div class="menu-category">
        <h3 class="menu-category-title">${category}</h3>
        ${items.map(item => `
          <div class="menu-item">
            <img src="${item.imageUrl || 'https://via.placeholder.com/100?text=Food'}" 
                 alt="${item.name}" 
                 class="menu-item-image">
            <div class="menu-item-info">
              <h4 class="menu-item-name">${item.name}</h4>
              <p class="menu-item-description">${item.description || ''}</p>
              <div class="menu-item-footer">
                <span class="menu-item-price">${utils.formatCurrency(item.price)}</span>
                <button class="add-to-cart-btn" data-item='${JSON.stringify(item)}' data-restaurant='${JSON.stringify({ id: restaurant.id, name: restaurant.name })}'>
                  Add +
                </button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `).join('');
    
    // Add to cart listeners
    document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const item = JSON.parse(e.target.dataset.item);
        const restaurant = JSON.parse(e.target.dataset.restaurant);
        addToCart(item, restaurant);
      });
    });
    
    modal.classList.add('active');
  } catch (error) {
    console.error('Error loading menu:', error);
    menuContainer.innerHTML = '<p>Error loading menu. Please try again.</p>';
  }
}

// ========================================
// CART MANAGEMENT
// ========================================

function addToCart(item, restaurant) {
  const cartKey = `${restaurant.id}_${item.id}`;
  
  if (state.cart[cartKey]) {
    state.cart[cartKey].quantity++;
  } else {
    state.cart[cartKey] = {
      ...item,
      restaurantId: restaurant.id,
      restaurantName: restaurant.name,
      quantity: 1
    };
  }
  
  updateCartUI();
  utils.showToast(`${item.name} added to cart!`, 'success');
  
  // Animate add to cart
  animateAddToCart();
}

function updateCartUI() {
  const cartItems = Object.values(state.cart);
  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  
  const cartBtn = document.getElementById('cart-btn');
  
  if (totalItems > 0) {
    cartBtn.classList.remove('hidden');
    document.querySelector('.cart-count').textContent = totalItems;
    document.querySelector('.cart-total').textContent = utils.formatCurrency(totalAmount);
  } else {
    cartBtn.classList.add('hidden');
  }
}

function animateAddToCart() {
  const cartBtn = document.getElementById('cart-btn');
  cartBtn.style.animation = 'none';
  setTimeout(() => {
    cartBtn.style.animation = 'pulse 0.5s ease';
  }, 10);
}

function openCart() {
  const modal = document.getElementById('cart-modal');
  const container = document.getElementById('cart-items-container');
  
  const cartItems = Object.values(state.cart);
  
  if (cartItems.length === 0) {
    container.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">Your cart is empty</p>';
    return;
  }
  
  container.innerHTML = cartItems.map(item => `
    <div class="cart-item">
      <div class="cart-item-info">
        <h4>${item.name}</h4>
        <p class="cart-item-restaurant">${item.restaurantName}</p>
        <p style="color: var(--primary-color); font-weight: 600;">${utils.formatCurrency(item.price)}</p>
      </div>
      <div class="cart-item-controls">
        <div class="quantity-control">
          <button class="quantity-btn" onclick="updateCartQuantity('${item.restaurantId}_${item.id}', -1)">−</button>
          <span class="quantity-value">${item.quantity}</span>
          <button class="quantity-btn" onclick="updateCartQuantity('${item.restaurantId}_${item.id}', 1)">+</button>
        </div>
      </div>
    </div>
  `).join('');
  
  updateCartSummary();
  modal.classList.add('active');
}

window.updateCartQuantity = function(cartKey, delta) {
  if (!state.cart[cartKey]) return;
  
  state.cart[cartKey].quantity += delta;
  
  if (state.cart[cartKey].quantity <= 0) {
    delete state.cart[cartKey];
  }
  
  updateCartUI();
  openCart(); // Refresh cart display
};

function updateCartSummary() {
  const cartItems = Object.values(state.cart);
  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const deliveryFee = 40;
  const taxes = subtotal * 0.05;
  const total = subtotal + deliveryFee + taxes;
  
  document.getElementById('cart-subtotal').textContent = utils.formatCurrency(subtotal);
  document.getElementById('cart-delivery-fee').textContent = utils.formatCurrency(deliveryFee);
  document.getElementById('cart-taxes').textContent = utils.formatCurrency(taxes);
  document.getElementById('cart-total').textContent = utils.formatCurrency(total);
}

async function proceedToCheckout() {
  if (Object.keys(state.cart).length === 0) {
    utils.showToast('Your cart is empty', 'error');
    return;
  }
  
  utils.showLoader(true);
  
  try {
    const cartItems = Object.values(state.cart);
    const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const deliveryFee = 40;
    const taxes = subtotal * 0.05;
    const total = subtotal + deliveryFee + taxes;
    
    // Group items by restaurant
    const ordersByRestaurant = cartItems.reduce((acc, item) => {
      if (!acc[item.restaurantId]) {
        acc[item.restaurantId] = {
          restaurantId: item.restaurantId,
          restaurantName: item.restaurantName,
          items: []
        };
      }
      acc[item.restaurantId].items.push({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity
      });
      return acc;
    }, {});
    
    // Create orders for each restaurant
    const orderPromises = Object.values(ordersByRestaurant).map(async (restaurantOrder) => {
      const order = {
        customerId: state.currentUser.uid,
        customerName: state.currentUser.displayName,
        customerPhone: state.currentUser.phoneNumber,
        restaurantId: restaurantOrder.restaurantId,
        restaurantName: restaurantOrder.restaurantName,
        items: restaurantOrder.items,
        subtotal: restaurantOrder.items.reduce((sum, item) => sum + (item.price * item.quantity), 0),
        deliveryFee: deliveryFee,
        taxes: taxes,
        total: total,
        status: 'pending',
        paymentStatus: 'pending',
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        deliveryAddress: state.currentLocation,
        timeline: {
          placed: firebase.firestore.FieldValue.serverTimestamp()
        }
      };
      
      return await collections.orders.add(order);
    });
    
    await Promise.all(orderPromises);
    
    // Clear cart
    state.cart = {};
    updateCartUI();
    
    utils.showLoader(false);
    closeModal('cart-modal');
    utils.showToast('Order placed successfully! 🎉', 'success');
    
    // Navigate to orders page
    navigateToPage('orders');
    
  } catch (error) {
    utils.showLoader(false);
    utils.showToast('Error placing order: ' + error.message, 'error');
    console.error(error);
  }
}

// ========================================
// ORDER TRACKING
// ========================================

function listenToActiveOrders() {
  collections.orders
    .where('customerId', '==', state.currentUser?.uid)
    .where('status', 'in', ['pending', 'accepted', 'preparing', 'ready', 'picked_up'])
    .onSnapshot((snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' || change.type === 'modified') {
          const order = { id: change.doc.id, ...change.doc.data() };
          
          // Show notification
          if (change.type === 'modified') {
            utils.playNotificationSound();
            utils.showNotification('Order Update', {
              body: `Your order is now ${order.status}`,
              icon: '/assets/icon-192x192.png'
            });
          }
          
          // Update UI if tracking modal is open
          if (state.activeOrderTracking === order.id) {
            updateTrackingUI(order);
          }
        }
      });
    });
}

function openOrderTracking(orderId) {
  state.activeOrderTracking = orderId;
  
  collections.orders.doc(orderId).get().then(doc => {
    if (doc.exists) {
      const order = { id: doc.id, ...doc.data() };
      displayTrackingModal(order);
    }
  });
}

function displayTrackingModal(order) {
  const modal = document.getElementById('tracking-modal');
  const timeline = document.getElementById('tracking-timeline');
  
  const stages = [
    { key: 'placed', label: 'Order Placed', icon: '📝' },
    { key: 'accepted', label: 'Order Accepted', icon: '✅' },
    { key: 'preparing', label: 'Preparing Food', icon: '👨‍🍳' },
    { key: 'ready', label: 'Ready for Pickup', icon: '📦' },
    { key: 'picked_up', label: 'Out for Delivery', icon: '🛵' },
    { key: 'delivered', label: 'Delivered', icon: '🎉' }
  ];
  
  const currentStageIndex = stages.findIndex(stage => stage.key === order.status);
  
  timeline.innerHTML = stages.map((stage, index) => `
    <div class="timeline-item ${index < currentStageIndex ? 'completed' : ''} ${index === currentStageIndex ? 'active' : ''}">
      <div class="timeline-icon">${stage.icon}</div>
      <div class="timeline-content">
        <h4>${stage.label}</h4>
        <p>${order.timeline[stage.key] ? utils.formatDateTime(order.timeline[stage.key]) : 'Pending'}</p>
      </div>
    </div>
  `).join('');
  
  // Display rider info if assigned
  if (order.riderId) {
    loadRiderInfo(order.riderId);
  } else {
    document.getElementById('rider-info').innerHTML = '<p style="text-align: center; color: var(--text-secondary);">Searching for delivery partner...</p>';
  }
  
  modal.classList.add('active');
}

async function loadRiderInfo(riderId) {
  const riderDoc = await collections.riders.doc(riderId).get();
  
  if (riderDoc.exists) {
    const rider = riderDoc.data();
    document.getElementById('rider-info').innerHTML = `
      <img src="${rider.photoURL || 'https://via.placeholder.com/60?text=👤'}" alt="${rider.name}" class="rider-avatar">
      <div class="rider-details">
        <h4>${rider.name}</h4>
        <p>📞 ${rider.phoneNumber}</p>
        <p>⭐ ${rider.rating?.toFixed(1) || 'New'}</p>
      </div>
      <button class="call-rider-btn" onclick="window.location.href='tel:${rider.phoneNumber}'">📞</button>
    `;
  }
}

function updateTrackingUI(order) {
  displayTrackingModal(order);
}

// ========================================
// SEARCH & FILTERS
// ========================================

function searchRestaurants(query) {
  if (!query) {
    displayRestaurants(state.restaurants);
    return;
  }
  
  const filtered = state.restaurants.filter(restaurant => 
    restaurant.name.toLowerCase().includes(query.toLowerCase()) ||
    restaurant.cuisine.some(c => c.toLowerCase().includes(query.toLowerCase()))
  );
  
  displayRestaurants(filtered);
}

function filterByMood(mood) {
  // Update active mood chip
  document.querySelectorAll('.mood-chip').forEach(chip => {
    chip.classList.remove('active');
  });
  event.target.classList.add('active');
  
  if (mood === 'all') {
    displayRestaurants(state.restaurants);
    return;
  }
  
  // Mock filtering logic (in production, use tags/metadata)
  const moodMap = {
    spicy: ['Indian', 'Mexican', 'Thai'],
    comfort: ['Pizza', 'Burger', 'Pasta'],
    healthy: ['Salad', 'Juice', 'Smoothie'],
    dessert: ['Dessert', 'Ice Cream', 'Bakery']
  };
  
  const filtered = state.restaurants.filter(restaurant =>
    restaurant.cuisine.some(c => moodMap[mood]?.includes(c))
  );
  
  displayRestaurants(filtered);
}

function filterByCategory(category) {
  const filtered = state.restaurants.filter(restaurant =>
    restaurant.cuisine.some(c => c.toLowerCase() === category)
  );
  
  displayRestaurants(filtered);
}

// ========================================
// NAVIGATION
// ========================================

function navigateToPage(page) {
  // Update active nav item
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');
  
  // Handle page-specific logic
  switch(page) {
    case 'home':
      loadRestaurants();
      break;
    case 'search':
      document.getElementById('search-input')?.focus();
      break;
    case 'orders':
      loadOrders();
      break;
    case 'account':
      showAccountPage();
      break;
  }
}

async function loadOrders() {
  utils.showLoader(true);
  
  try {
    const snapshot = await collections.orders
      .where('customerId', '==', state.currentUser.uid)
      .orderBy('createdAt', 'desc')
      .limit(10)
      .get();
    
    state.orders = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    
    utils.showLoader(false);
    displayOrders(state.orders);
  } catch (error) {
    utils.showLoader(false);
    console.error('Error loading orders:', error);
  }
}

function displayOrders(orders) {
  // This would display in a dedicated orders section
  // For brevity, showing as toast
  utils.showToast(`You have ${orders.length} orders`, 'info');
}

function showAccountPage() {
  // This would show account details in a dedicated section
  utils.showToast('Account page coming soon!', 'info');
}

// ========================================
// UTILITY
// ========================================

function closeModal(modalId) {
  document.getElementById(modalId).classList.remove('active');
}