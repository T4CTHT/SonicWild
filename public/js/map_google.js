// public/js/map_google.js
export function addGoogleMapPlane(scene, lat = 12.950339, lon = 77.688126, zoom = 16, apiKey = 'YOUR_API_KEY') {
    const size = '640x640'; // pixels
    const url = `https://maps.googleapis.com/maps/api/staticmap?center=${lat},${lon}&zoom=${zoom}&size=${size}&maptype=satellite&key=${apiKey}`;

    const loader = new THREE.TextureLoader();
    loader.load(url, (texture) => {
        const geometry = new THREE.PlaneGeometry(5, 5); // Adjust size to fit your scene
        const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
        const mapPlane = new THREE.Mesh(geometry, material);
        mapPlane.rotation.x = -Math.PI / 2;
        mapPlane.position.y = -0.01; // Slightly below sphere

        scene.add(mapPlane);

        // Add mic marker
        const micGeometry = new THREE.SphereGeometry(0.05, 16, 16);
        const micMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        const mic = new THREE.Mesh(micGeometry, micMaterial);
        mic.position.set(0, 0.01, 0); // Slightly above map
        scene.add(mic);
    }, undefined, (err) => {
        console.error('Failed to load Google Map texture:', err);
    });
}
