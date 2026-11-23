class AdminFinanceView {
    static render() {
        const fees = StorageAdapter.get(STORAGE_KEYS.FEES, { commissionRate: 8.5 });
        const logs = AuditRepository.getAll();

        const content = `
            <div class="space-y-8">
                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 class="font-serif text-2xl font-bold text-white">Platform Commission Governance</h2>
                        <p class="text-xs text-gray-400 mt-1">Applied automatically to all vendor sub-orders during escrow checkout.</p>
                    </div>
                    <form onsubmit="event.preventDefault(); AdminService.updateCommissionRate(this.rate.value); showToast('Commission rate updated!'); AppController.render();" class="flex items-center gap-2">
                        <input type="number" step="0.1" min="0" max="50" name="rate" value="${fees.commissionRate}" class="w-24 bg-charcoal-900 border border-gray-700 rounded-xl px-3 py-2 text-sm text-gold-400 font-bold">
                        <span class="text-sm text-gray-400">%</span>
                        <button type="submit" class="bg-gold-500 text-charcoal-900 font-bold px-4 py-2 rounded-xl text-xs hover:bg-gold-400">Update</button>
                    </form>
                </div>

                <div class="bg-charcoal-800 border border-gray-800 rounded-3xl p-6 space-y-4">
                    <h2 class="font-serif text-2xl font-bold text-white">Immutable Sovereign Audit Log (${logs.length})</h2>
                    <div class="space-y-3">
                        ${logs
                            .map(
                                l => `
                            <div class="bg-charcoal-900 border border-gray-700 rounded-2xl p-4 text-xs flex flex-col sm:flex-row justify-between gap-2">
                                <div>
                                    <span class="text-gold-400 font-bold">[${l.action}]</span>
                                    <span class="text-white font-semibold ml-1">${l.target}</span>
                                    <span class="text-gray-400 ml-2">by ${l.actor}</span>
                                    <p class="text-gray-300 mt-1">${l.details}</p>
                                </div>
                                <span class="text-gray-500 shrink-0">${l.timestamp}</span>
                            </div>
                        `
                            )
                            .join('')}
                    </div>
                </div>
            </div>
        `;

        return renderAdminLayout('admin-finance', content);
    }
}
