// Compiled, never run. This fails when the type definitions stop working.
import restifyRouterMagic, { Route, RouteFactory } from "../../index.js";

interface Request {
    params: Record<string, string>;
}

interface Response {
    send(body: unknown): void;
}

export const route: Route = {
    name: "detail",
    get(req: Request, res: Response, next) {
        res.send(req.params.name);
        next();
    },
    post: [(req, res, next) => next(), async (req: Request, res: Response) => res.send("done")]
};

export const factory: RouteFactory = (server, path, options) => ({
    get: (req, res) => res.send(path + options.suffix)
});

export const asyncFactory: RouteFactory = async (server, path) => ({
    name: "async",
    get: (req, res) => res.send(path)
});

export function setup(server: object): void {
    restifyRouterMagic(server, { sync: true }, (error) => error);
}
