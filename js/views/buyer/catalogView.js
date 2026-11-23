class CatalogView {
    static render() {
        const publicProducts = ProductRepository.getPublicCatalog();
        const filtered = FilterService.apply(publicProducts);
        const categories = ['Rings', 'Necklaces', 'Earrings', 'Bracelets'];
        const metals = ['18K White Gold', '18K Yellow Gold', '18K Rose Gold', 'Platinum', 'Silver 925'];

        return `
            ${renderNavbar()}
            <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full fade-in">
                <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4 border-b border-gray-800 pb-6">
                    <div>
                        <h1 class="font-serif text-3xl font-bold text-white">Haute Jewelry Collection</h1>
                        <p class="text-xs text-gray-400 mt-1">Showing verified listings across all approved ateliers (${filtered.length} items)</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-3 w-full md:w-auto">
                        <input
                            type="text"
                            placeholder="Search piece, stone, shop..."
                            value="${FilterService.query}"
                            oninput="FilterService.setQuery(this.value)"
                            class="bg-charcoal-800 border border-gray-700 rounded-xl px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-gold-500 flex-1 md:w-56"
                        >
                        <select onchange="FilterService.setSort(this.value)" class="bg-charcoal-800 border border-gray-700 rounded-xl px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-gold-500">
                            <option value="default" ${FilterService.sortBy === 'default' ? 'selected' : ''}>Featured Order</option>
                            <option value="price-asc" ${FilterService.sortBy === 'price-asc' ? 'selected' : ''}>Price: Low to High</option>
                            <option value="price-desc" ${FilterService.sortBy === 'price-desc' ? 'selected' : ''}>Price: High to Low</option>
                        </select>
                        <button type="button" onclick="FilterService.reset()" class="bg-charcoal-800 border border-gray-700 px-4 py-2 rounded-xl text-sm text-gray-300 hover:border-gold-500">Reset</button>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-4 gap-8">
                    <aside class="bg-charcoal-800/50 border border-gray-800 rounded-2xl p-6 h-fit space-y-6">
                        <h3 class="font-bold text-sm text-gold-400 uppercase tracking-wider">Filter Facets</h3>
                        <div>
                            <label class="text-xs text-gray-400 block mb-2.5 font-medium">Category</label>
                            <div class="space-y-2 text-sm text-gray-300">
                                ${categories
                                    .map(
                                        c => `
                                    <label class="flex items-center gap-2.5 cursor-pointer hover:text-gold-400">
                                        <input type="checkbox" class="accent-gold-500" ${FilterService.categories.has(c) ? 'checked' : ''} onchange="FilterService.toggleCategory('${c}')">
                                        <span>${c}</span>
                                    </label>
                                `
                                    )
                                    .join('')}
                            </div>
                        </div>
                        <div>
                            <label class="text-xs text-gray-400 block mb-2.5 font-medium">Precious Metal</label>
                            <div class="space-y-2 text-sm text-gray-300">
                                ${metals
                                    .map(
                                        m => `
                                    <label class="flex items-center gap-2.5 cursor-pointer hover:text-gold-400">
                                        <input type="checkbox" class="accent-gold-500" ${FilterService.metals.has(m) ? 'checked' : ''} onchange="FilterService.toggleMetal('${m}')">
                                        <span>${m}</span>
                                    </label>
                                `
                                    )
                                    .join('')}
                            </div>
                        </div>
                    </aside>

                    <div class="md:col-span-3">
                        ${
                            filtered.length === 0
                                ? `<div class="text-center py-20 bg-charcoal-800/30 border border-gray-800 rounded-3xl">
                                    <p class="text-gray-400 mb-4">No creations match the selected filters.</p>
                                    <button type="button" onclick="FilterService.reset()" class="bg-gold-500 text-charcoal-900 font-bold px-5 py-2.5 rounded-xl text-sm">Clear Filters</button>
                                   </div>`
                                : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                    ${filtered.map(p => renderProductCard(p)).join('')}
                                   </div>`
                        }
                    </div>
                </div>
            </main>
            ${renderFooter()}
        `;
    }
}
