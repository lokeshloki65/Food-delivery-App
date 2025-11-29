// Utility Functions

// Show Toast Notification
function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${getToastIcon(type)}</span>
    <span class="toast-message">${message}</span>
  `;
  document.body.appendChild(toast);
  
  setTimeout(() => toast.classList.add('show'), 100);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function getToastIcon(type) {
  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  };
  return icons[type] || icons.info;
}

// Loading Spinner
function showLoader(show = true) {
  let loader = document.getElementById('global-loader');
  if (!loader) {
    loader = document.createElement('div');
    loader.id = 'global-loader';
    loader.innerHTML = '<div class="spinner"></div>';
    document.body.appendChild(loader);
  }
  loader.style.display = show ? 'flex' : 'none';
}

// Format Currency
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0
  }).format(amount);
}

// Format Date/Time
function formatDateTime(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

// Get Time-based Greeting
function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return { text: 'Good Morning', emoji: '☀️', suggestion: 'How about some breakfast?' };
  if (hour < 17) return { text: 'Good Afternoon', emoji: '🌤️', suggestion: 'Lunch time!' };
  if (hour < 21) return { text: 'Good Evening', emoji: '🌆', suggestion: 'Dinner plans?' };
  return { text: 'Good Night', emoji: '🌙', suggestion: 'Late night cravings?' };
}

// Calculate Distance (Haversine Formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Debounce Function
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Generate Unique ID
function generateId(prefix = '') {
  return prefix + Date.now() + Math.random().toString(36).substr(2, 9);
}

// Skeleton Loader HTML
function skeletonLoader(count = 3) {
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="skeleton-card">
        <div class="skeleton-img"></div>
        <div class="skeleton-text"></div>
        <div class="skeleton-text short"></div>
      </div>
    `;
  }
  return html;
}

// Play Notification Sound
function playNotificationSound() {
  const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBCxzvejVgjMGHm7A7+OZSA0PVqzn77BdGAg+lvLsvHUpBSh4yO/aizsIGGS36+qhUhELTKXh8bllHAU2jdXuy4AyBSF0wPHekUcLEla05fK0aB4GQJXc8sFuJAQmeMLu2Ys/CBhku+zsn1AQDFG');
  audio.play().catch(e => console.log('Audio play failed:', e));
}

// Image Upload to Firebase Storage
async function uploadImage(file, path) {
  const storageRef = storage.ref(`${path}/${Date.now()}_${file.name}`);
  const snapshot = await storageRef.put(file);
  return await snapshot.ref.getDownloadURL();
}

// Get Current User Role
async function getCurrentUserRole() {
  const user = auth.currentUser;
  if (!user) return null;
  const userDoc = await collections.users.doc(user.uid).get();
  return userDoc.exists ? userDoc.data().role : null;
}

// Request Notification Permission
async function requestNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }
  return Notification.permission === 'granted';
}

// Show Browser Notification
function showNotification(title, options = {}) {
  if (Notification.permission === 'granted') {
    new Notification(title, {
      icon: '/assets/icon-192x192.png',
      badge: '/assets/badge-72x72.png',
      ...options
    });
  }
}

// Export all utilities
window.utils = {
  showToast,
  showLoader,
  formatCurrency,
  formatDateTime,
  getGreeting,
  calculateDistance,
  debounce,
  generateId,
  skeletonLoader,
  playNotificationSound,
  uploadImage,
  getCurrentUserRole,
  requestNotificationPermission,
  showNotification
};