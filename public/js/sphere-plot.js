// sphere-plot.js

//import { addMapPlane } from './map_plane.js'; // Top of the file
import { addGoogleMapPlane } from './map_google.js';



document.addEventListener("DOMContentLoaded", function () {
  setTimeout(() => {
    document.getElementById("defaultImage").style.display = "none";
    document.getElementById("content").style.display = "block"; 
}, 2000); // Delay optional
  let plotPotsEnabled = true; // Default state for plotting pots
  let plotTracksEnabled = true; // Default state for plotting tracks

  // Checkbox listeners to toggle plotting behavior
  const plotPotentialsCheckbox = document.getElementById("plotPotentials");
  const plotAllSourcesCheckbox = document.getElementById("plotAllSources");
  let micSensitivityThreshold = 0; // Default sensitivity is "Quite" (0)

  plotPotentialsCheckbox.addEventListener("change", () => {
    plotPotsEnabled = plotPotentialsCheckbox.checked;
    console.log(`Plot Potentials: ${plotPotsEnabled}`);
});

plotAllSourcesCheckbox.addEventListener("change", () => {
    plotTracksEnabled = plotAllSourcesCheckbox.checked;
    console.log(`Plot All Sources: ${plotTracksEnabled}`);
});

const micSensitivitySlider = document.getElementById("micSensitivity"); // Get the slider element

micSensitivitySlider.addEventListener("input", () => {
    micSensitivityThreshold = micSensitivitySlider.value / 100; // Normalize to a 0-1 range
    console.log(`Mic Sensitivity Threshold: ${micSensitivityThreshold}`);
});

// Three.js setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);

// Initialize the renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0xffffff);
document.body.appendChild(renderer.domElement);

// Set default camera position
camera.position.set(0, 0, 2); 

// Points logic
  const points = []; // Array to store all points in the scene
  const maxLifePot = 2; // Lifespan for Pot points
  const maxLifeTrack = 5; // Lifespan for Track points

  // Lighting
  const DirectionalLight = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(DirectionalLight);

  const pointLight = new THREE.PointLight(0xffffff, 1);
  pointLight.position.set(5, 5, 5);
  scene.add(pointLight);

// Create a group for all elements
const unitGroup = new THREE.Group();
scene.add(unitGroup); // Add the group to the scene
unitGroup.rotation.x = (-60 * Math.PI) / 180; // Convert degrees to radians

  // Hemisphere geometry
  const hemisphereGeometry = new THREE.SphereGeometry(1, 16, 16, 0, Math.PI, 0, Math.PI);
  const hemisphereMaterial = new THREE.MeshBasicMaterial({ color: 0x0000ff, transparent: true, opacity: 0.25, wireframe: true });
  const hemisphere = new THREE.Mesh(hemisphereGeometry, hemisphereMaterial);
  const radius = hemisphereGeometry.parameters.radius;
  unitGroup.add(hemisphere);

//Add map plane
// addMapPlane(scene); // Bangalore coordinates and zoom level
const apiKey = 'AIzaSyCAHGZKQBJFUsH9TjNUQ9TIrK78jhmnzQU';
//addGoogleMapPlane(scene, 12.950339, 77.688126, 16, apiKey);

  

// Ground plane
  const groundGeometry = new THREE.CircleGeometry(1.05, 32);
  const groundMaterial = new THREE.MeshBasicMaterial({ color: 0x328327, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  unitGroup.add(ground);

// Custom Axes Helper to limit Y-axis to only positive
  const customAxesHelper = () => {
  const group = new THREE.Group();

  // Create the X-axis (+x direction, red color)
  const xAxisMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
  const xAxisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), // Start point
      new THREE.Vector3(1.5, 0, 0), // End point (+x)
  ]);
  const xAxis = new THREE.Line(xAxisGeometry, xAxisMaterial);
  unitGroup.add(xAxis);

  // Create the Y-axis (+y direction only, green color)
  const yAxisMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
  const yAxisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), // Start point
      new THREE.Vector3(0, -1.5, 0), // End point (+y)
  ]);
  const yAxis = new THREE.Line(yAxisGeometry, yAxisMaterial);
  unitGroup.add(yAxis);

  // Create the Z-axis (+z direction, blue color)
  const zAxisMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff });
  const zAxisGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0), // Start point
      new THREE.Vector3(0, 0, 1.5), // End point (+z)
  ]);
  const zAxis = new THREE.Line(zAxisGeometry, zAxisMaterial);
  unitGroup.add(zAxis);

  return group;
};

// Add the custom axes to the group
const axesHelper = customAxesHelper();
unitGroup.add(axesHelper); // Add the axes to the group

// Labels
const loader = new THREE.FontLoader();
  loader.load('https://threejs.org/examples/fonts/helvetiker_regular.typeface.json', function (font) {
      const createLabel = (text, color, position) => {
          const textGeometry = new THREE.TextGeometry(text, { size: 0.1, height: 0.01, font });
          const textMaterial = new THREE.MeshBasicMaterial({ color });
          const label = new THREE.Mesh(textGeometry, textMaterial);
          label.position.set(position.x, position.y, position.z);
          unitGroup.add(label);
      };

      createLabel('N', 0xff0000, { x: -1.2, y: 0, z: 0 });
      createLabel('E', 0x00ff00, { x: 0, y: 1.2, z: 0 });
      createLabel('Up', 0x0000ff, { x: 0, y: 0, z: 1.2 });
      createLabel('S', 0xff0000, { x: +1.2, y: 0, z: 0 });
      createLabel('W', 0x00ff00, { x: 0, y: -1.2, z: 0 });
  });

  // Orbit Controls for the camera
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;
  controls.enableRotate = false; // Disable rotation
  const zoomInLimit = 2 * hemisphereGeometry.parameters.radius;
  controls.minDistance = zoomInLimit; // Minimum distance the camera can be from the target
  controls.maxDistance = 30; // (Optional) Set a maximum zoom-out distance

///////////////////////////////////////////////////////////////////////////////////////


  // Points logic
  window.addPot_sphere = function (x, y, z, E) {
    if (!plotPotsEnabled || E < micSensitivityThreshold) return;

    // Limit the number of points to avoid performance issues
    if (points.length >= 300) {
        const oldestPoint = points.shift(); // Remove the oldest point from the array
        unitGroup.remove(oldestPoint); // Remove the oldest point from the scene
        oldestPoint.geometry.dispose(); // Dispose of the geometry
        oldestPoint.material.dispose(); // Dispose of the material
    }

    // Ensure E is within the valid range [0, 1]
    const normalizedE = Math.min(1, Math.max(0, E));

    // Calculate the color based on E
    const r = Math.round(100 * normalizedE); // Red scales up as E increases
    const g = 0; // Green remains constant
    const b = Math.round(300 * (1 - normalizedE)); // Blue scales down as E increases
    const color = (r << 16) | (g << 8) | b; // Combine RGB into hex color

    const size = 0.015; // Small size for Pot points
    const geometry = new THREE.SphereGeometry(size, 16, 16);
    const material = new THREE.MeshBasicMaterial({ color });
    const point = new THREE.Mesh(geometry, material);
    point.position.set(x, y, z);
    point.id = id;
    point.life = maxLifePot; // Set lifespan for the point
    point.createdAt = Date.now(); // Track creation time
    points.push(point); // Add to points array
    unitGroup.add(point); // Add to the scene
};

  // Map to store colors assigned to IDs
const trackColors = new Map();

function generateRandomColor() {
    const r = Math.floor(Math.random() * 256); // Random value for red (0-255)
    const g = Math.floor(Math.random() * 256); // Random value for green (0-255)
    const b = Math.floor(Math.random() * 256); // Random value for blue (0-255)
    return (r << 16) | (g << 8) | b; // Combine RGB into a single hex color
}

// AddTrack: Handles plotting Track points
window.addTrack_sphere = function (id, tag, x, y, z, activity) {
  if (!plotTracksEnabled) return;

  // Limit the number of points to avoid performance issues
  if (points.length >= 200) {
    const oldestPoint = points.shift();
      unitGroup.remove(oldestPoint);
      oldestPoint.geometry.dispose();
      oldestPoint.material.dispose();

      // Check if any other points with the same ID still exist
      const stillExists = points.some(p => p.id === oldestPoint.id);

      if (!stillExists && oldestPoint.id) {
          const li = document.getElementById(`legend-${oldestPoint.id}`);
          if (li) li.remove();
      }
  }

  // Check if the ID already has an assigned color; if not, generate a new one
  if (!trackColors.has(id)) {
      const newColor = generateRandomColor();
      trackColors.set(id, newColor); // Assign and store the color for this ID
      console.log(`Assigned dark full-bodied color ${newColor.toString(16)} to id: ${id}`);
  }
  const color = trackColors.get(id); // Retrieve the color for this ID

  const size = 0.05; // Larger size for Track points
  const geometry = new THREE.SphereGeometry(size, 16, 16);
  const material = new THREE.MeshBasicMaterial({ color });
  const point = new THREE.Mesh(geometry, material);
  point.position.set(x, y, z);
  point.life = maxLifeTrack; // Set lifespan for the point
  point.createdAt = Date.now(); // Track creation time
  points.push(point); // Add to points array
  unitGroup.add(point); // Add to the scene

  const legendList = document.getElementById("trackLegendList");
  if (!document.getElementById(`legend-${id}`)) {
      const li = document.createElement("li");
      li.id = `legend-${id}`;
      li.textContent = id.toString();
      li.style.color = `#${color.toString(16).padStart(6, '0')}`; // Match dot color
      legendList.appendChild(li);
  }

};

/////////////////////////////////////////////////////////////////////////////////////

// Checkbox functionality
    const plotAllSources = document.getElementById('plotAllSources');       
// Sidebar toggle functionality for the left
    const leftSidebar = document.getElementById('leftSidebar');
    const toggleLeftButton = document.getElementById('toggleLeftButton');
    toggleLeftButton.addEventListener('click', () => {
    leftSidebar.classList.toggle('open');
  });

  async function fetchGlobalSettings() {
    const response = await fetch('/global-settings');
    const data = await response.json();
    console.log('Project Name:', data.projectName);
    console.log('Device ID:', data.deviceId);

    // Use the data as needed
    document.getElementById('projectName').innerText = data.projectName || 'N/A';
    document.getElementById('deviceId').innerText = data.deviceId || 'N/A';
}

// Add slider for Z-axis rotation
const zRotationSlider = document.getElementById("zRotation");
zRotationSlider.addEventListener("input", () => {
    const angleInDegrees = zRotationSlider.value; // Get slider value
    unitGroup.rotation.z = (angleInDegrees * Math.PI) / 180; // Convert degrees to radians for Three.js
    console.log(`Unit rotated to Z-axis: ${angleInDegrees} degrees`);
});

// Add slider for X-axis rotation
const xRotationSlider = document.getElementById("xRotation");
xRotationSlider.addEventListener("input", () => {
    const angleInDegrees = xRotationSlider.value; // Get slider value
    unitGroup.rotation.x = -1*(angleInDegrees * Math.PI) / 180; // Convert degrees to radians for Three.js
    console.log(`Unit rotated to X-axis: ${angleInDegrees} degrees`);
});

// Zoom slider element
const zoomSlider = document.getElementById("zoomSlider");

// Add an event listener for zoom slider input
zoomSlider.addEventListener("input", () => {
    const zoomLevel = parseFloat(zoomSlider.value); // Get slider value
    controls.minDistance = zoomLevel; // Set minimum zoom distance
    controls.maxDistance = zoomLevel * 2; // Optional: Set maximum zoom-out distance as a factor of zoomLevel
    console.log(`Zoom level set to: ${zoomLevel}`);
});

// Set initial zoom level to match slider's default value
controls.minDistance = parseFloat(zoomSlider.value);
controls.maxDistance = parseFloat(zoomSlider.value) * 2; // Optional: Adjust maximum zoom-out based on initial slider value

/////////////////////////////////////////////////////////////////////////////////////

  let lastTime = 0;
  function animate(timestamp) {
      if (timestamp - lastTime > 1500) { // 16ms for ~60fps
          controls.update();
          renderer.render(scene, camera);
          lastTime = timestamp;
      }
      requestAnimationFrame(animate);
  }
  animate();

});