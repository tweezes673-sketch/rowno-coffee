# Three.js — local offline dependency
- Package: three 0.160.1 (THREE.REVISION 160)
- Official npm tarball metadata: https://registry.npmjs.org/three/0.160.1
- Verified npm integrity: sha512-Bgl2wPJypDOZ1stAxwfWAcJ0WQf7QzlptsxkjYiURPz+n5k4RBDLsq+6f9Y75TYxn6aHLcWz+JNmwTOXWrQTBQ==
- Imported only package/build/three.min.js as three.r160.min.js and package/LICENSE as THREE-LICENSE.txt.
- The legacy global build is deliberately vendored so the static file:// build can run without a module server, CDN, or network. The original source includes its normal deprecation warning. No changes were made to the library.
- pack-textures.js contains 21 original high-resolution photographed/composited face/side/back maps as WebP data URIs plus the coffee bean texture. They are loaded lazily by pack3d.js.
