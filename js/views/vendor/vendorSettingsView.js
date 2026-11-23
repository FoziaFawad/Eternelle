class VendorSettingsView {
    static render() {
        const shop = VendorService.getActiveVendorShop();
        if (!shop) return renderVendorLayout('vendor-settings', '');

        const content = `
            <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-8 space-y-6">
                <h1 class="font-serif text-2xl font-bold text-white">Boutique Profile Settings</h1>
                <form onsubmit="event.preventDefault(); VendorService.updateShopProfile('${shop.id}', { name: this.name.value, origin: this.origin.value, description: this.description.value }); showToast('Boutique profile updated!'); AppController.render();" class="space-y-4">
                    <div>
                        <label class="block text-xs text-gray-400 uppercase mb-1.5">Boutique Name</label>
                        <input type="text" name="name" required value="${shop.name}" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200">
                    </div>
                    <div>
                        <label class="block text-xs text-gray-400 uppercase mb-1.5">Atelier Origin</label>
                        <input type="text" name="origin" required value="${shop.origin || ''}" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200">
                    </div>
                    <div>
                        <label class="block text-xs text-gray-400 uppercase mb-1.5">Artisan Bio & Sourcing Philosophy</label>
                        <textarea name="description" rows="3" required class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-200">${shop.description}</textarea>
                    </div>
                    <button type="submit" class="bg-gold-500 text-charcoal-900 font-bold px-6 py-3 rounded-xl text-sm hover:bg-gold-400 transition">Save Boutique Changes</button>
                </form>
            </div>
        `;

        return renderVendorLayout('vendor-settings', content);
    }
}
