class AdminProductsView {
    static render() {
        const products = ProductRepository.getAll();

        const content = `
            <div class="space-y-6">
                <div>
                    <h1 class="font-serif text-3xl font-bold text-white">Catalog Compliance Moderation (${products.length})</h1>
                    <p class="text-xs text-gray-400 mt-1">Approve, flag, or delist any product across all vendor boutiques.</p>
                </div>

                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl overflow-x-auto">
                    <table class="w-full text-left border-collapse text-sm">
                        <thead class="bg-charcoal-900 text-gray-400 uppercase text-xs border-b border-gray-700">
                            <tr>
                                <th class="p-4">Masterpiece</th>
                                <th class="p-4">Boutique</th>
                                <th class="p-4">Price</th>
                                <th class="p-4">Status</th>
                                <th class="p-4">Moderation</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-800">
                            ${products
                                .map(
                                    p => `
                                <tr>
                                    <td class="p-4 font-bold text-white">${p.title}</td>
                                    <td class="p-4 text-gold-400 text-xs font-semibold">${p.shopName}</td>
                                    <td class="p-4 text-gray-200">$${p.price.toLocaleString()}</td>
                                    <td class="p-4">
                                        <span class="status-pill ${
                                            p.status === PRODUCT_STATUS.APPROVED
                                                ? 'bg-emerald-500/10 text-emerald-400'
                                                : 'bg-red-500/10 text-red-400'
                                        }">${p.status}</span>
                                    </td>
                                    <td class="p-4 flex gap-2">
                                        <button type="button" onclick="AdminService.setProductStatus('${p.id}', PRODUCT_STATUS.APPROVED); showToast('Listing approved.'); AppController.render();" class="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-xs font-semibold">Approve</button>
                                        <button type="button" onclick="AdminService.setProductStatus('${p.id}', PRODUCT_STATUS.DELISTED); showToast('Listing delisted.', 'error'); AppController.render();" class="px-3 py-1 rounded-lg bg-red-500/15 text-red-400 text-xs font-semibold">Delist</button>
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

        return renderAdminLayout('admin-products', content);
    }
}
