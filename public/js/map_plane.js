// map_plane.js

export function addMapPlane(scene, lat = 12.950339, lon = 77.688126, zoom = 16) {
    const tileSize = 256;
    const scale = Math.pow(2, zoom);

    // Convert lat/lon to tile X/Y
    const xTile = Math.floor((lon + 180) / 360 * scale);
    const yTile = Math.floor(
        (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * scale
    );

    const loader = new THREE.TextureLoader();

    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            const tileX = xTile + dx;
            const tileY = yTile + dy;
            const url = `https://tile.openstreetmap.org/${zoom}/${tileX}/${tileY}.png`;

            loader.load(url, (texture) => {
                const geometry = new THREE.PlaneGeometry(1, 1); // 1x1 unit per tile
                const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
                const tile = new THREE.Mesh(geometry, material);

                // Position relative to center tile
                tile.position.x = dx;
                tile.position.y = -dy; // invert Y to match map orientation
                tile.rotation.x = -Math.PI / 2;

                scene.add(tile);
            });
        }
    }

    // Add mic marker at center
    const micGeometry = new THREE.SphereGeometry(0.05, 16, 16);
    const micMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const mic = new THREE.Mesh(micGeometry, micMaterial);
    mic.position.set(0, 0.01, 0); // Slightly above map
    scene.add(mic);
}
