class AdminUsersView {
    static render() {
        const users = UserRepository.getAll();

        const content = `
            <div class="space-y-6">
                <h1 class="font-serif text-3xl font-bold text-white">User Account Governance (${users.length})</h1>
                <div class="space-y-3">
                    ${users
                        .map(
                            u => `
                        <div class="bg-charcoal-800 border border-gray-800 rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                            <div>
                                <div class="font-bold text-white text-base">${u.name}</div>
                                <div class="text-xs text-gray-400">${u.email} &bull; Role: <span class="text-gold-400 font-semibold">${u.role}</span></div>
                            </div>
                            <div class="flex items-center gap-3">
                                <span class="status-pill ${u.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}">${u.status}</span>
                                ${
                                    u.role !== ROLES.ADMIN
                                        ? `<button type="button" onclick="AdminService.toggleUserSuspension('${u.id}'); showToast('Account status updated.'); AppController.render();" class="px-3.5 py-1.5 rounded-xl bg-charcoal-900 border border-gray-700 hover:border-gold-500 text-xs text-gray-200">
                                            ${u.status === 'ACTIVE' ? 'Freeze Account' : 'Restore Account'}
                                           </button>`
                                        : ''
                                }
                            </div>
                        </div>
                    `
                        )
                        .join('')}
                </div>
            </div>
        `;

        return renderAdminLayout('admin-users', content);
    }
}
