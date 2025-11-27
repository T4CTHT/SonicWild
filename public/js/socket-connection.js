document.addEventListener("DOMContentLoaded", function () {
  // Dynamically determine the WebSocket connection based on the current page's URL and port
  const currentPort = window.location.port || '8080';
  const socket = io(`http://localhost:${currentPort}`); // Connect to the correct WebSocket server

  // Listen for "tracks" data
  socket.on("tracks", (data) => {
    if (data && Array.isArray(data.src)) {
      data.src.forEach((point) => {
        const { id, tag, x, y, z, activity } = point; // Destructure "tracks" data
        if (x !== undefined && y !== undefined && z !== undefined && activity !== undefined) {
          // Call addTrack with required parameters
          if (typeof addTrack_sphere === "function") {
            addTrack_sphere(id, tag, x, y, z, activity); // Call addTrack for sphere_plot.js
          }
          // Call addTrack_graph with required parameters
          if (typeof addTrack_graph === "function") {
            addTrack_graph(id, tag, x, y, z, activity); // Call addTrack_graph for graph_plot.js
          }
        }
      });
    }
  });

  // Listen for "pots" data
  socket.on("pots", (data) => {
    if (data && Array.isArray(data.src)) {
      data.src.forEach((point) => {
        const { x, y, z, E } = point; // Destructure "pots" data
        if (x !== undefined && y !== undefined && z !== undefined && E !== undefined) {
          // Call addPot_sphere with required parameters
          if (typeof addPot_sphere === "function") {
            addPot_sphere(x, y, z, E); // Call addPot for sphere_plot.js
          }
          // Call addPot_graph with required parameters
          if (typeof addPot_graph === "function") {
            addPot_graph(x, y, z, E); // Call addPot_graph for graph_plot.js
          }
        }
      });
    }
  });
});