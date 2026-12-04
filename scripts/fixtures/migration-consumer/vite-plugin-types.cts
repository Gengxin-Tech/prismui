import prismuiPlugin from 'vite-plugin-prismui';
const plugin = prismuiPlugin({query: 'react'});
const name: string = plugin.name;
export {plugin, name};
