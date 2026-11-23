function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `px-4 py-3 rounded-xl text-sm font-medium shadow-2xl pointer-events-auto transition duration-300 transform translate-y-2 opacity-0 flex items-center gap-3 border ${
        type === 'success'
            ? 'bg-charcoal-800 border-gold-500/50 text-gold-400'
            : 'bg-red-950 border-red-500/50 text-red-200'
    }`;
    toast.innerHTML = `<i class="fa-solid ${
        type === 'success' ? 'fa-gem' : 'fa-triangle-exclamation'
    }"></i><span>${message}</span>`;

    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.remove('translate-y-2', 'opacity-0'));

    setTimeout(() => {
        toast.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

function updateCartBadges() {
    const count = CartService.getCount();
    document.querySelectorAll('.cart-count-badge').forEach(badge => {
        badge.textContent = count;
        badge.classList.toggle('hidden', count === 0);
    });
}
