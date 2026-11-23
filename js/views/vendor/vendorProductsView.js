class VendorProductsView {
    static render() {
        const shop = VendorService.getActiveVendorShop();
        if (!shop) return renderVendorLayout('vendor-products', '');
        const products = ProductRepository.getByShop(shop.id);

        const content = `
            <div class="space-y-6">
                <div class="flex justify-between items-center">
                    <h1 class="font-serif text-3xl font-bold text-white">Catalog & Vault (${products.length})</h1>
                    <button type="button" onclick="VendorProductsView.openCreateModal()" class="bg-gold-500 text-charcoal-900 font-bold px-5 py-2.5 rounded-xl text-sm hover:bg-gold-400 transition">
                        + Publish Piece
                    </button>
                </div>

                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl overflow-x-auto">
                    <table class="w-full text-left border-collapse text-sm">
                        <thead class="bg-charcoal-900 text-gray-400 uppercase text-xs border-b border-gray-700">
                            <tr>
                                <th class="p-4">Piece</th>
                                <th class="p-4">Metal / Carat</th>
                                <th class="p-4">Price</th>
                                <th class="p-4">Stock</th>
                                <th class="p-4">Governance</th>
                                <th class="p-4">Action</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-800">
                            ${products
                                .map(
                                    p => `
                                <tr>
                                    <td class="p-4 font-bold text-white">${p.title}</td>
                                    <td class="p-4 text-gray-300">${p.metal} &bull; ${p.carat}</td>
                                    <td class="p-4 text-gold-400 font-bold">$${p.price.toLocaleString()}</td>
                                    <td class="p-4 text-gray-300">${p.stock}</td>
                                    <td class="p-4">
                                        <span class="status-pill ${
                                            p.status === PRODUCT_STATUS.APPROVED
                                                ? 'bg-emerald-500/10 text-emerald-400'
                                                : 'bg-red-500/10 text-red-400'
                                        }">${p.status}</span>
                                    </td>
                                    <td class="p-4">
                                        <button type="button" onclick="ProductRepository.delete('${p.id}'); AppController.render(); showToast('Piece removed from vault.');" class="text-red-400 hover:text-red-300">
                                            <i class="fa-solid fa-trash"></i>
                                        </button>
                                    </td>
                                </tr>
                            `
                                )
                                .join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        return renderVendorLayout('vendor-products', content);
    }

    static openCreateModal() {
        ModalService.open(`
            <div class="space-y-4">
                <h3 class="font-serif text-2xl font-bold text-white">Publish Jewelry Masterpiece</h3>
                <form onsubmit="event.preventDefault(); VendorProductsView.handleCreate(this);" class="space-y-4">
                    <input type="text" name="title" required placeholder="Masterpiece Title (e.g. Gilgit Aquamarine Pendant)" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-gray-200 focus:border-gold-500 focus:outline-none">
                    <div class="grid grid-cols-2 gap-3">
                        <input type="number" name="price" required min="50" placeholder="Price (USD)" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-gray-200 focus:border-gold-500 focus:outline-none">
                        <input type="number" name="stock" required min="1" value="1" placeholder="Stock Qty" class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-gray-200 focus:border-gold-500 focus:outline-none">
                    </div>
                    <div class="grid grid-cols-3 gap-3">
                        <select name="category" class="bg-charcoal-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-200">
                            <option value="Rings">Rings</option>
                            <option value="Necklaces">Necklaces</option>
                            <option value="Earrings">Earrings</option>
                            <option value="Bracelets">Bracelets</option>
                        </select>
                        <select name="metal" class="bg-charcoal-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-200">
                            <option value="18K White Gold">18K White Gold</option>
                            <option value="18K Yellow Gold">18K Yellow Gold</option>
                            <option value="Silver 925">Silver 925</option>
                            <option value="Platinum">Platinum</option>
                        </select>
                        <input type="text" name="carat" required placeholder="Carat (3.2 ct)" class="bg-charcoal-900 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-200">
                    </div>
                    <textarea name="description" rows="2" required placeholder="Gemstone origin, certification, and artisan hallmark details..." class="w-full bg-charcoal-900 border border-gray-700 rounded-xl px-4 py-2.5 text-sm text-gray-200 focus:border-gold-500 focus:outline-none"></textarea>
                    <button type="submit" class="w-full bg-gold-500 text-charcoal-900 font-bold py-3 rounded-xl text-sm hover:bg-gold-400 transition">Publish to Storefront</button>
                </form>
            </div>
        `);
    }

    static handleCreate(form) {
        const shop = VendorService.getActiveVendorShop();
        if (!shop) return;
        VendorService.createProduct(shop, {
            title: form.title.value,
            price: form.price.value,
            stock: form.stock.value,
            category: form.category.value,
            metal: form.metal.value,
            carat: form.carat.value,
            description: form.description.value
        });
        ModalService.close();
        showToast('Masterpiece published to your boutique!');
        AppController.render();
    }
}
