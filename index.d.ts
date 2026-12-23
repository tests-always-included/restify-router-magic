export default function restifyRouterMagic(server: object, callback?: CompletionCallback): void;
export default function restifyRouterMagic(server: object, config: RestifyRouterMagicConfig, callback?: CompletionCallback): void;

interface RestifyRouterMagicConfig {
    camelCase?: "force" | "never" | "both";
    indexName?: string;
    indexWithSlash?: "force" | "never" | "both";
    options?: any;
    routesMatch?: string;
    routesPath?: string;
    sync?: boolean;
}

type CompletionCallback = (error?: object) => void;

export type RouteHandler = (
    request: any,
    response: any,
    next: (error?: any) => void
) => any;

export type RouteObject = {
    name?: string;
    [method: string]: RouteHandler | RouteHandler[] | string | undefined;
};

export type RouteFactory = (
    server: any,
    path: string,
    options: any
) => RouteObject | Promise<RouteObject>;

export type Route = RouteObject | RouteFactory;
