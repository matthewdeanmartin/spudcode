import { Hono } from 'hono';

const app = new Hono();
app.get('/hello/:name', c => c.text('Hello, ' + c.req.param('name') + '!'));
export default app;
