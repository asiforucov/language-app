import { createBrowserRouter, createHashRouter } from 'react-router';
import { routes } from './routes';

export function createAppRouter() {
  return import.meta.env.VITE_HASH_ROUTER === '1'
    ? createHashRouter(routes)
    : createBrowserRouter(routes);
}
