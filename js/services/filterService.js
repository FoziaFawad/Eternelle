class FilterService {
    static categories = new Set();
    static metals = new Set();
    static shopSlug = '';
    static query = '';
    static sortBy = 'default';

    static toggleCategory(cat) {
        if (this.categories.has(cat)) this.categories.delete(cat);
        else this.categories.add(cat);
        AppController.render();
    }

    static toggleMetal(metal) {
        if (this.metals.has(metal)) this.metals.delete(metal);
        else this.metals.add(metal);
        AppController.render();
    }

    static setQuery(q) {
        this.query = q || '';
        AppController.render();
    }

    static setSort(sortBy) {
        this.sortBy = sortBy;
        AppController.render();
    }

    static reset() {
        this.categories.clear();
        this.metals.clear();
        this.shopSlug = '';
        this.query = '';
        this.sortBy = 'default';
        AppController.render();
    }

    static apply(products) {
        let filtered = [...products];

        if (this.query.trim()) {
            const q = this.query.toLowerCase();
            filtered = filtered.filter(
                p =>
                    p.title.toLowerCase().includes(q) ||
                    p.category.toLowerCase().includes(q) ||
                    p.metal.toLowerCase().includes(q) ||
                    (p.shopName && p.shopName.toLowerCase().includes(q))
            );
        }

        if (this.categories.size > 0) {
            filtered = filtered.filter(p => this.categories.has(p.category));
        }

        if (this.metals.size > 0) {
            filtered = filtered.filter(p => this.metals.has(p.metal));
        }

        if (this.sortBy === 'price-asc') {
            filtered.sort((a, b) => a.price - b.price);
        } else if (this.sortBy === 'price-desc') {
            filtered.sort((a, b) => b.price - a.price);
        }

        return filtered;
    }
}
