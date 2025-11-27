var totalFrames;
var refreshFrame;

var watchPot;
var hasPotential = false;

var watchTrack;

// Refresh params for mobile
if (window.innerWidth < 992) {
    totalFrames = 40;
    refreshFrame = 20;
} else {
    totalFrames = 80;
    refreshFrame = 20;
}

/*
 * Chart bundle containing chart and chart data
 */
class ChartBundle {
    constructor(type, labelString, minValue, maxValue, stepSize) {
        this.chart = null; // Chart.js element
        this.data = []; // Data for the chart
        this.datasets = []; // Chart.js datasets

        // Generate datasets for sources
        rgbValueStrings.forEach((color, index) => {
            this.data.push([]);
            const dataset = {
                label: `Source ${index}`,
                borderColor: color,
                data: this.data[index],
                fill: false,
                cubicInterpolationMode: 'monotone',
            };
            this.datasets.push(dataset);
        });

        // Chart setup
        this.chartSetup = {
            datasets: this.datasets,
        };

        // Create the chart
        this.chart = new Chart(document.getElementById(type).getContext('2d'), {
            type: "line",
            data: this.chartSetup,
            options: {
                animation: false,
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    xAxes: [{
                        type: 'linear',
                        ticks: {
                            min: 0,
                            max: totalFrames * refreshFrame,
                        },
                        scaleLabel: {
                            display: true,
                            labelString: 'Time',
                        },
                    }],
                    yAxes: [{
                        ticks: {
                            min: minValue,
                            max: maxValue,
                            stepSize: stepSize,
                        },
                        scaleLabel: {
                            display: true,
                            labelString: labelString,
                        },
                    }],
                },
                legend: { display: false },
            },
        });
    }
}

/*
 * Initialize Azimuth and Elevation Charts
 */
const azimuthChart = new ChartBundle('azimuthChart', 'Azimuth (degrees)', -180, 180, 30);
const elevationChart = new ChartBundle('elevationChart', 'Elevation (degrees)', -180, 180, 30);

/*
 * Update Azimuth and Elevation Charts
 */
var framCnt = 0;

document.addEventListener('tracking', function(e) {
    if (framCnt % refreshFrame === 0) {
        currentFrame.sources.forEach((source, index) => {
            const { x, y, z, active } = source;
            const timestamp = currentFrame.timestamp;

            const azimuth = Math.atan2(y, x) * (180 / Math.PI); // Convert to degrees
            const elevation = Math.acos(z / Math.sqrt(x * x + y * y + z * z)) * (180 / Math.PI); // Convert to degrees

            if (active) {
                azimuthChart.data[index].push({ x: timestamp, y: azimuth });
                elevationChart.data[index].push({ x: timestamp, y: elevation });
            } else {
                azimuthChart.data[index].push({ x: timestamp, y: null });
                elevationChart.data[index].push({ x: timestamp, y: null });
            }

            // Limit data points to totalFrames
            if (azimuthChart.data[index].length > totalFrames) {
                azimuthChart.data[index].shift();
                elevationChart.data[index].shift();
            }
        });

        // Update the charts
        azimuthChart.chart.update();
        elevationChart.chart.update();
    }
    framCnt++;
});

/*
 * HTML required for charts
 * <canvas id="azimuthChart" class="graph"></canvas>
 * <canvas id="elevationChart" class="graph"></canvas>
 */