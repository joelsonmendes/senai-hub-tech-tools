import {defineConfig} from 'vite';
import {randomUUID} from 'node:crypto';
const id=randomUUID();
export default defineConfig({define:{'import.meta.env.VITE_BUILD_ID':JSON.stringify(id)},plugins:[{name:'hub-build-version',generateBundle(){this.emitFile({type:'asset',fileName:'build-version.json',source:JSON.stringify({id,version:'28'})})}}]});
