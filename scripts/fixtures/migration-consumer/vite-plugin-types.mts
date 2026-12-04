import prismuiPlugin from 'vite-plugin-prismui';
import type {Plugin} from 'vite';

const plugin: Plugin = prismuiPlugin({query: 'react'});
export {plugin};
