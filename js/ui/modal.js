class ModalService {
    static open(innerHtml) {
        const root = document.getElementById('modal-root');
        if (!root) return;

        root.innerHTML = `
            <div class="bg-charcoal-800 border border-gold-500/30 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative fade-in max-h-[90vh] overflow-y-auto">
                <button type="button" onclick="ModalService.close()" aria-label="Close modal" class="absolute top-5 right-5 text-gray-400 hover:text-white w-8 h-8 rounded-full bg-charcoal-900 flex items-center justify-center">
                    <i class="fa-solid fa-xmark"></i>
                </button>
                ${innerHtml}
            </div>
        `;
        root.classList.remove('hidden');
        root.classList.add('flex');
    }

    static close() {
        const root = document.getElementById('modal-root');
        if (!root) return;
        root.classList.add('hidden');
        root.classList.remove('flex');
        root.innerHTML = '';
    }
}
