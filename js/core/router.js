class Router {
    static currentRoute = 'home';
    static routeParams = {};

    static navigate(route, params = {}) {
        const permittedRoute = RouteGuard.check(route);
        this.currentRoute = permittedRoute;
        this.routeParams = permittedRoute === route ? params : {};
        window.scrollTo({ top: 0, behavior: 'smooth' });
        AppController.render();
    }
}
