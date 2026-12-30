// This build ships without its own types. Its API is the same as the main one.
declare module 'maplibre-gl/dist/maplibre-gl-csp' {
  import * as maplibregl from 'maplibre-gl';
  export default maplibregl;
}
