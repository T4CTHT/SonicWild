// sphere-plot-react.js - Modified for React integration
// This script will be loaded dynamically and initialize the Three.js scene

(function() {
  'use strict';

  // Wait for DOM to be ready
  function initializeSpherePlot() {
    // Check if Three.js is available
    if (typeof THREE === 'undefined') {
      console.error('Three.js not loaded');
      return;
    }

    // Find the container
    const container = document.getElementById('three-container');
    if (!container) {
      console.error('Three.js container not found');
      return;
    }

    // Clear any existing content
    container.innerHTML = '';

    // Three.js setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.offsetWidth / container.offsetHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    
    renderer.setSize(container.offsetWidth, container.offsetHeight);
    renderer.setClearColor(0x1a1a1a); // Dark background
    container.appendChild(renderer.domElement);

    // Set default camera position
    camera.position.set(0, 0, 2);

    // Points logic
    const points = [];
    const maxLifePot = 2;
    const maxLifeTrack = 5;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    // Create a group for all elements
    const unitGroup = new THREE.Group();
    scene.add(unitGroup);
    unitGroup.rotation.x = (-60 * Math.PI) / 180;

    // Hemisphere geometry
    const hemisphereGeometry = new THREE.SphereGeometry(1, 16, 16, 0, Math.PI, 0, Math.PI);
    const hemisphereMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x0000ff, 
      transparent: true, 
      opacity: 0.25, 
      wireframe: true 
    });
    const hemisphere = new THREE.Mesh(hemisphereGeometry, hemisphereMaterial);
    unitGroup.add(hemisphere);

    // Google Maps ground plane
    let mapPlane = null;
    const initGoogleMapsPlane = () => {
      if (typeof google !== 'undefined' && google.maps) {
        try {
          // Create a simple plane for now - we'll enhance this with actual Google Maps
          const planeGeometry = new THREE.PlaneGeometry(2, 2);
          const planeMaterial = new THREE.MeshBasicMaterial({ 
            color: 0x4a5568, 
            transparent: true, 
            opacity: 0.8,
            side: THREE.DoubleSide 
          });
          mapPlane = new THREE.Mesh(planeGeometry, planeMaterial);
          mapPlane.rotation.x = -Math.PI / 2;
          mapPlane.position.y = -1.05;
          unitGroup.add(mapPlane);
          
          console.log('Google Maps plane initialized');
        } catch (error) {
          console.error('Error initializing Google Maps plane:', error);
        }
      } else {
        console.log('Google Maps not loaded yet, retrying...');
        setTimeout(initGoogleMapsPlane, 1000);
      }
    };

    // Initialize Google Maps plane
    initGoogleMapsPlane();

    // Ground plane
    const groundGeometry = new THREE.CircleGeometry(1.05, 32);
    const groundMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x328327, 
      transparent: true, 
      opacity: 0.5, 
      side: THREE.DoubleSide 
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    unitGroup.add(ground);

    // Custom Axes Helper
    const createCustomAxes = () => {
      const group = new THREE.Group();

      // X-axis (red)
      const xAxisMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
      const xAxisGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1.5, 0, 0),
      ]);
      const xAxis = new THREE.Line(xAxisGeometry, xAxisMaterial);
      group.add(xAxis);

      // Y-axis (green)
      const yAxisMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
      const yAxisGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -1.5, 0),
      ]);
      const yAxis = new THREE.Line(yAxisGeometry, yAxisMaterial);
      group.add(yAxis);

      // Z-axis (blue)
      const zAxisMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff });
      const zAxisGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 1.5),
      ]);
      const zAxis = new THREE.Line(zAxisGeometry, zAxisMaterial);
      group.add(zAxis);

      return group;
    };

    const axesHelper = createCustomAxes();
    unitGroup.add(axesHelper);

    // Labels
    const loader = new THREE.FontLoader();
    loader.load('https://threejs.org/examples/fonts/helvetiker_regular.typeface.json', function (font) {
      const createLabel = (text, color, position) => {
        const textGeometry = new THREE.TextGeometry(text, { 
          size: 0.1, 
          height: 0.01, 
          font 
        });
        const textMaterial = new THREE.MeshBasicMaterial({ color });
        const label = new THREE.Mesh(textGeometry, textMaterial);
        label.position.set(position.x, position.y, position.z);
        unitGroup.add(label);
      };

      createLabel('N', 0xff0000, { x: -1.2, y: 0, z: 0 });
      createLabel('E', 0x00ff00, { x: 0, y: 1.2, z: 0 });
      createLabel('Up', 0x0000ff, { x: 0, y: 0, z: 1.2 });
      createLabel('S', 0xff0000, { x: 1.2, y: 0, z: 0 });
      createLabel('W', 0x00ff00, { x: 0, y: -1.2, z: 0 });
    });

    // Orbit Controls
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableZoom = false;
    controls.enableRotate = false;
    const zoomInLimit = 2 * hemisphereGeometry.parameters.radius;
    controls.minDistance = zoomInLimit;
    controls.maxDistance = 30;

    // Track colors map
    const trackColors = new Map();

    function generateRandomColor() {
      const r = Math.floor(Math.random() * 256);
      const g = Math.floor(Math.random() * 256);
      const b = Math.floor(Math.random() * 256);
      return (r << 16) | (g << 8) | b;
    }

    // Global functions for adding points
    window.addPot_sphere = function (x, y, z, E) {
      const plotPotentialsCheckbox = document.getElementById('plotPotentials');
      const micSensitivitySlider = document.getElementById('micSensitivity');
      
      if (!plotPotentialsCheckbox?.checked || !micSensitivitySlider) return;
      
      const micSensitivityThreshold = micSensitivitySlider.value / 100;
      if (E < micSensitivityThreshold) return;

      // Limit points for performance
      if (points.length >= 300) {
        const oldestPoint = points.shift();
        unitGroup.remove(oldestPoint);
        oldestPoint.geometry.dispose();
        oldestPoint.material.dispose();
      }

      const normalizedE = Math.min(1, Math.max(0, E));
      const r = Math.round(100 * normalizedE);
      const g = 0;
      const b = Math.round(300 * (1 - normalizedE));
      const color = (r << 16) | (g << 8) | b;

      const size = 0.015;
      const geometry = new THREE.SphereGeometry(size, 16, 16);
      const material = new THREE.MeshBasicMaterial({ color });
      const point = new THREE.Mesh(geometry, material);
      point.position.set(x, y, z);
      point.life = maxLifePot;
      point.createdAt = Date.now();
      points.push(point);
      unitGroup.add(point);
    };

    window.addTrack_sphere = function (id, tag, x, y, z, activity) {
      const plotAllSourcesCheckbox = document.getElementById('plotAllSources');
      if (!plotAllSourcesCheckbox?.checked) return;

      // Limit points for performance
      if (points.length >= 500) {
        const oldestPoint = points.shift();
        unitGroup.remove(oldestPoint);
        oldestPoint.geometry.dispose();
        oldestPoint.material.dispose();
      }

      if (!trackColors.has(id)) {
        const newColor = generateRandomColor();
        trackColors.set(id, newColor);
        console.log(`Assigned color ${newColor.toString(16)} to id: ${id}`);
      }
      const color = trackColors.get(id);

      const size = 0.05;
      const geometry = new THREE.SphereGeometry(size, 16, 16);
      const material = new THREE.MeshBasicMaterial({ color });
      const point = new THREE.Mesh(geometry, material);
      point.position.set(x, y, z);
      point.life = maxLifeTrack;
      point.createdAt = Date.now();
      points.push(point);
      unitGroup.add(point);
    };

    // Control sliders
    const setupSlider = (id, callback) => {
      const slider = document.getElementById(id);
      if (slider) {
        slider.addEventListener('input', () => {
          callback(parseFloat(slider.value));
        });
      }
    };

    setupSlider('zRotation', (value) => {
      unitGroup.rotation.z = (value * Math.PI) / 180;
    });

    setupSlider('xRotation', (value) => {
      unitGroup.rotation.x = -1 * (value * Math.PI) / 180;
    });

    setupSlider('zoomSlider', (value) => {
      controls.minDistance = value;
      controls.maxDistance = value * 2;
    });

    // Animation loop
    let lastTime = 0;
    function animate(timestamp) {
      if (timestamp - lastTime > 16) { // ~60fps
        controls.update();
        renderer.render(scene, camera);
        lastTime = timestamp;
      }
      requestAnimationFrame(animate);
    }
    animate();

    // Handle window resize
    const handleResize = () => {
      const width = container.offsetWidth;
      const height = container.offsetHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    window.addEventListener('resize', handleResize);

    console.log('Sphere plot initialized successfully');
  }

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeSpherePlot);
  } else {
    initializeSpherePlot();
  }
})();
