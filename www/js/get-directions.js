// ============ CONFIGURATION ============
const SIMARA_COORDS = { lat: 12.8055, lon: 122.0474 };
const SIMARA_ISLAND_RADIUS_KM = 15;
const GEOAPIFY_API_KEY = '9a11bf7a766c45e29baf9f8eb1104500';

let map;
let routeControl = null;
let userMarker = null;
let destinationMarker = null;
let userLocation = null;
let destinationCoords = null;
let destinationTitle = 'San Jose, Corcuera';
let destinationAddress = 'Simara Island, Corcuera, Romblon, Philippines';
let isRouting = false;

const MAP_TILES = {
    voyager: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
};

// ============ INITIALIZATION ============
document.addEventListener('DOMContentLoaded', function () {
    const params = new URLSearchParams(window.location.search);
    const destLat = parseFloat(params.get('destLat')) || SIMARA_COORDS.lat;
    const destLng = parseFloat(params.get('destLng')) || SIMARA_COORDS.lon;
    const title = params.get('title') || 'San Jose, Corcuera';
    const address = params.get('address') || 'Simara Island, Corcuera, Romblon, Philippines';
    const startLat = parseFloat(params.get('startLat')) || SIMARA_COORDS.lat;
    const startLng = parseFloat(params.get('startLng')) || SIMARA_COORDS.lon;
    const image = params.get('image') || '';   // optional destination image URL

    destinationTitle = title;
    destinationAddress = address;
    destinationCoords = { lat: destLat, lon: destLng };
    userLocation = { lat: startLat, lon: startLng };

    document.querySelector('.title').textContent = `Directions to ${title}`;
    document.getElementById('locationTitle').textContent = title;
    document.getElementById('locationAddress').textContent = address;

    // Show destination image if one was provided, otherwise fall back to icon
    setLocationImage(image);

    const initMapDelayed = function () {
        if (typeof L === 'undefined') {
            setTimeout(initMapDelayed, 100);
            return;
        }
        createMap(startLat, startLng, destLat, destLng, title);
    };
    initMapDelayed();

    setupEventListeners(title);
    getUserLocation();
});

// ============ LOCATION IMAGE ============
// Sets the destination image in the SELECTED LOCATION card.
// If imageUrl is empty/falsy or the image fails to load, falls back to the icon.
function setLocationImage(imageUrl) {
    const img = document.getElementById('locationImage');
    const icon = document.getElementById('locationIcon');
    if (!img || !icon) return;

    if (imageUrl) {
        img.onerror = function () {
            img.hidden = true;
            img.removeAttribute('src');
            icon.style.display = '';
        };
        img.onload = function () {
            img.hidden = false;
            icon.style.display = 'none';
        };
        img.src = imageUrl;
        img.alt = destinationTitle;
    } else {
        img.hidden = true;
        img.removeAttribute('src');
        icon.style.display = '';
    }
}

// ============ MAP CREATION ============
function createMap(startLat, startLng, destLat, destLng, title) {
    if (map) map.remove();

    map = L.map('map', {
        zoomControl: true,
        fadeAnimation: true,
        zoomAnimation: true
    }).setView([startLat, startLng], 12);

    L.tileLayer(MAP_TILES.voyager, {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(map);

    L.control.scale({ metric: true, position: 'bottomleft' }).addTo(map);
    map.zoomControl.setPosition('bottomright');

    // 1. Drop the FIXED destination pin
    addDestinationMarker(destLat, destLng, title);

    // 2. Drop the movable user pin
    addUserMarker(startLat, startLng);

    // 3. Fit both into view
    map.fitBounds([[startLat, startLng], [destLat, destLng]], { padding: [40, 40] });

    // 4. Tap-to-move: clicking the map moves ONLY the green pin.
    map.on('click', function (e) {
        userLocation = { lat: e.latlng.lat, lon: e.latlng.lng };
        addUserMarker(userLocation.lat, userLocation.lon);
        clearRoute();
        showToast('📍 Start point updated. Tap Confirm to recalculate.');
    });
}

// ============ MARKERS ============
function addUserMarker(lat, lng) {
    if (userMarker) map.removeLayer(userMarker);

    const userIcon = L.divIcon({
        html: `<div style="position: relative; width: 40px; height: 40px;">
            <div style="
                position: absolute; top: 0; left: 50%; transform: translateX(-50%);
                width: 32px; height: 32px;
                background: linear-gradient(135deg, #10b981, #059669);
                border-radius: 50%;
                box-shadow: 0 4px 15px rgba(16, 185, 129, 0.4);
                border: 3px solid white;
                display: flex; align-items: center; justify-content: center;
                z-index: 2;
            ">
                <div style="width: 12px; height: 12px; background: white; border-radius: 50%;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.2);"></div>
            </div>
            <div style="
                position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
                width: 0; height: 0;
                border-left: 8px solid transparent;
                border-right: 8px solid transparent;
                border-top: 12px solid #059669;
                z-index: 1;
            "></div>
            <div style="
                position: absolute; top: -28px; left: 50%; transform: translateX(-50%);
                background: #1e293b; color: white;
                padding: 2px 8px; border-radius: 8px;
                font-size: 9px; white-space: nowrap;
                font-family: 'Poppins', sans-serif; z-index: 3;
            ">📍 You</div>
        </div>`,
        iconSize: [40, 50],
        iconAnchor: [20, 50],
        className: 'user-marker'
    });

    userMarker = L.marker([lat, lng], {
        icon: userIcon,
        draggable: false,
        keyboard: false,
        zIndexOffset: 200
    }).addTo(map);
}

function addDestinationMarker(lat, lng, title) {
    if (destinationMarker) map.removeLayer(destinationMarker);

    const destIcon = L.divIcon({
        html: `<div style="position: relative; width: 40px; height: 40px;">
            <div style="
                position: absolute; top: 0; left: 50%; transform: translateX(-50%);
                width: 32px; height: 32px;
                background: linear-gradient(135deg, #ef4444, #dc2626);
                border-radius: 50%;
                box-shadow: 0 4px 15px rgba(239, 68, 68, 0.4);
                border: 3px solid white;
                display: flex; align-items: center; justify-content: center;
                z-index: 2;
            ">
                <div style="width: 12px; height: 12px; background: white; border-radius: 50%;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.2);"></div>
            </div>
            <div style="
                position: absolute; bottom: 0; left: 50%; transform: translateX(-50%);
                width: 0; height: 0;
                border-left: 8px solid transparent;
                border-right: 8px solid transparent;
                border-top: 12px solid #dc2626;
                z-index: 1;
            "></div>
            <div style="
                position: absolute; top: -28px; left: 50%; transform: translateX(-50%);
                background: #1e293b; color: white;
                padding: 2px 8px; border-radius: 8px;
                font-size: 9px; white-space: nowrap;
                max-width: 120px; overflow: hidden; text-overflow: ellipsis;
                font-family: 'Poppins', sans-serif; z-index: 3;
            ">🏁 ${title}</div>
        </div>`,
        iconSize: [40, 50],
        iconAnchor: [20, 50],
        className: 'destination-marker'
    });

    destinationMarker = L.marker([lat, lng], {
        icon: destIcon,
        draggable: false,
        keyboard: false,
        zIndexOffset: 100
    }).addTo(map);
}

// ============ ROUTING ============
function calculateRoute(startLat, startLng, endLat, endLng, title) {
    if (isRouting) return;
    isRouting = true;

    if (routeControl) {
        map.removeLayer(routeControl);
        routeControl = null;
    }

    const confirmBtn = document.getElementById('confirmBtn');
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<span class="btn-loader"></span> Calculating Route...';

    const travelContext = getTravelContext(startLat, startLng, endLat, endLng);

    const url = `https://api.geoapify.com/v1/routing?waypoints=${startLat},${startLng}|${endLat},${endLng}&mode=drive&apiKey=${GEOAPIFY_API_KEY}`;

    fetch(url)
        .then(function (response) {
            if (!response.ok) throw new Error(`Routing request failed: ${response.status}`);
            return response.json();
        })
        .then(function (data) {
            if (!data.features || !data.features.length) throw new Error('No route returned');

            const route = data.features[0];

            const straightKm = travelContext.directDistanceKm;
            const routedKm = (route.properties.distance || 0) / 1000;
            if (straightKm > 0 && routedKm > straightKm * 8) {
                throw new Error('Routed distance unrealistic for island crossing');
            }

            routeControl = L.geoJSON(route, {
                style: {
                    color: '#2563eb',
                    weight: 5,
                    opacity: 0.9,
                    lineCap: 'round',
                    lineJoin: 'round'
                }
            }).addTo(map);

            map.fitBounds(routeControl.getBounds(), { padding: [40, 40] });

            const distance = routedKm.toFixed(1);
            const time = Math.round((route.properties.time || 0) / 60);
            showRouteSummary(title, distance, time,
                getTravelRecommendation(Number(distance), true, travelContext.isIslandCrossing));

            confirmBtn.innerHTML = 'Route Found ✓';
            confirmBtn.className = 'confirm-btn success';
            confirmBtn.disabled = false;
            isRouting = false;
        })
        .catch(function (error) {
            console.warn('Road routing failed:', error);
            handleNoRoadRoute(title, startLat, startLng, endLat, endLng);
        });
}

// ============ MULTI-LEG ISLAND ROUTE ============
function handleNoRoadRoute(title, startLat, startLng, endLat, endLng) {
    const confirmBtn = document.getElementById('confirmBtn');
    const travelContext = getTravelContext(startLat, startLng, endLat, endLng);

    const legs = buildIslandRoute(startLat, startLng, endLat, endLng, travelContext);

    routeControl = L.layerGroup().addTo(map);

    legs.forEach(function (leg) {
        const polyline = L.polyline(leg.points, {
            color: leg.color,
            weight: leg.weight,
            opacity: leg.opacity,
            dashArray: leg.dashArray || null,
            lineCap: 'round',
            lineJoin: 'round'
        });
        polyline.addTo(routeControl);

        if (leg.label) {
            const mid = leg.points[Math.floor(leg.points.length / 2)];
            const badge = L.marker(mid, {
                icon: L.divIcon({
                    html: `<div style="
                        background:${leg.color}; color:#fff;
                        width:22px; height:22px; border-radius:50%;
                        display:flex; align-items:center; justify-content:center;
                        font-size:11px; font-weight:600; font-family:'Poppins',sans-serif;
                        border:2px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,0.3);
                    ">${leg.label}</div>`,
                    iconSize: [22, 22],
                    iconAnchor: [11, 11],
                    className: 'leg-badge'
                })
            });
            badge.addTo(routeControl);
        }
    });

    const bounds = L.latLngBounds(legs.flatMap(l => l.points));
    map.fitBounds(bounds, { padding: [40, 40] });

    showRouteSummary(
        title,
        '--',
        '--',
        getTravelRecommendation(travelContext.directDistanceKm, false, travelContext.isIslandCrossing)
    );

    confirmBtn.innerHTML = 'Travel Plan Ready ✓';
    confirmBtn.className = 'confirm-btn success';
    confirmBtn.disabled = false;
    isRouting = false;
}

function buildIslandRoute(startLat, startLng, endLat, endLng, travelContext) {
    const legs = [];

    if (travelContext.isIslandCrossing) {
        const departurePort = { lat: 13.7565, lon: 121.0583 }; // Batangas Port
        const arrivalPort = { lat: 12.8098, lon: 122.0467 };   // Corcuera pier

        legs.push({
            points: [
                [startLat, startLng],
                [(startLat + departurePort.lat) / 2 + 0.05, (startLng + departurePort.lon) / 2],
                [departurePort.lat, departurePort.lon]
            ],
            color: '#2563eb',
            weight: 4,
            opacity: 0.85,
            label: '1'
        });

        legs.push({
            points: [
                [departurePort.lat, departurePort.lon],
                [arrivalPort.lat, arrivalPort.lon]
            ],
            color: '#0f766e',
            weight: 4,
            opacity: 0.9,
            dashArray: '10 8',
            label: '2'
        });

        legs.push({
            points: [
                [arrivalPort.lat, arrivalPort.lon],
                [endLat, endLng]
            ],
            color: '#2563eb',
            weight: 4,
            opacity: 0.85,
            label: '3'
        });

        return legs;
    }

    legs.push({
        points: [[startLat, startLng], [endLat, endLng]],
        color: '#0f766e',
        weight: 4,
        opacity: 0.85,
        dashArray: '10 8'
    });
    return legs;
}

// ============ TRAVEL CONTEXT ============
function getTravelContext(startLat, startLng, endLat, endLng) {
    const directDistanceKm = calculateDistance(startLat, startLng, endLat, endLng);
    const originToSimaraKm = calculateDistance(startLat, startLng, SIMARA_COORDS.lat, SIMARA_COORDS.lon);
    const destinationToSimaraKm = calculateDistance(endLat, endLng, SIMARA_COORDS.lat, SIMARA_COORDS.lon);

    return {
        directDistanceKm: directDistanceKm,
        originToSimaraKm: originToSimaraKm,
        destinationToSimaraKm: destinationToSimaraKm,
        isIslandCrossing:
            destinationToSimaraKm <= SIMARA_ISLAND_RADIUS_KM &&
            originToSimaraKm > SIMARA_ISLAND_RADIUS_KM
    };
}

function getTravelRecommendation(distanceKm, hasRoadRoute, isIslandCrossing) {
    if (isIslandCrossing) {
        return {
            icon: 'fa-ship',
            label: 'Local boat (barko) or ferry needed',
            detail: 'Leg 1: drive to the port. Leg 2: ferry crossing. Leg 3: drive to your destination. Check the local boat or ferry schedule.'
        };
    }

    if (!hasRoadRoute) {
        if (distanceKm > 100) {
            return {
                icon: 'fa-plane',
                label: 'Long-distance travel required',
                detail: `No connected road route from your current location. Check boat/ferry and flight options for this ${distanceKm.toFixed(1)} km trip.`
            };
        }
        return {
            icon: 'fa-ship',
            label: 'Boat or ferry may be needed',
            detail: `No connected road route from your current location. This ${distanceKm.toFixed(1)} km trip may require an island crossing.`
        };
    }

    if (distanceKm <= 1.5) {
        return {
            icon: 'fa-person-walking',
            label: 'Walking is recommended',
            detail: 'This destination is nearby.'
        };
    }
    return {
        icon: 'fa-car',
        label: 'Land travel is recommended',
        detail: 'A road route is available from your current location by car, motorcycle, or tricycle.'
    };
}

// ============ ROUTE SUMMARY (OUTSIDE MAP) ============
function showRouteSummary(title, distance, time, recommendation) {
    const existingSummary = document.querySelector('.route-summary');
    if (existingSummary) existingSummary.remove();

    const summaryDiv = document.createElement('div');
    summaryDiv.className = 'route-summary';
    summaryDiv.innerHTML = `
        <div class="route-info">
            <strong>${title}</strong>
            <div class="route-details">
                <i class="fa fa-road"></i> ${distance} km &nbsp;|&nbsp;
                <i class="fa fa-clock"></i> ${time} min
            </div>
            <div class="travel-recommendation">
                <i class="fa ${recommendation.icon}"></i>
                <strong>${recommendation.label}</strong>
                <small>${recommendation.detail}</small>
            </div>
        </div>
        <button class="route-close" onclick="clearRoute()">✕ Close</button>
    `;

    const locationSection = document.querySelector('.location-section');
    if (locationSection && locationSection.parentNode) {
        locationSection.parentNode.insertBefore(summaryDiv, locationSection);
    } else {
        document.querySelector('.container').appendChild(summaryDiv);
    }
}

window.clearRoute = function () {
    if (routeControl) {
        map.removeLayer(routeControl);
        routeControl = null;
    }
    const summary = document.querySelector('.route-summary');
    if (summary) summary.remove();

    const confirmBtn = document.getElementById('confirmBtn');
    confirmBtn.innerHTML = 'Confirm Location';
    confirmBtn.className = 'confirm-btn';
    confirmBtn.disabled = false;
};

// ============ TOAST ============
function showToast(message, duration) {
    duration = duration || 1800;
    let toast = document.getElementById('mapToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'mapToast';
        toast.className = 'map-toast';
        document.querySelector('.map').appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
        toast.classList.remove('visible');
    }, duration);
}

// ============ LOCATION MANAGEMENT ============
// The ONLY function that moves the red destination pin.
function updateDestination(lat, lng, title) {
    destinationCoords = { lat: lat, lon: lng };
    destinationTitle = title || 'Selected Location';

    document.getElementById('locationTitle').textContent = destinationTitle;
    document.getElementById('locationAddress').textContent = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    document.querySelector('.title').textContent = `Directions to ${destinationTitle}`;

    // Search results have no image — revert to icon
    setLocationImage('');

    addDestinationMarker(lat, lng, destinationTitle);
    clearRoute();
}

function searchLocation(query) {
    const url = `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(query)}&apiKey=${GEOAPIFY_API_KEY}&format=json&limit=5`;

    return fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data.results && data.results.length > 0) {
                return data.results.map(function (result) {
                    return {
                        name: result.name || result.street || result.city || 'Unknown',
                        address: result.formatted || result.address_line1 || '',
                        lat: result.lat,
                        lon: result.lon
                    };
                });
            }
            return [];
        })
        .catch(function () {
            return [];
        });
}

// ============ EVENT LISTENERS ============
function setupEventListeners(title) {
    const confirmBtn = document.getElementById('confirmBtn');
    confirmBtn.addEventListener('click', function () {
        if (destinationCoords && userLocation) {
            calculateRoute(
                userLocation.lat,
                userLocation.lon,
                destinationCoords.lat,
                destinationCoords.lon,
                destinationTitle
            );
        } else {
            alert('Please wait for your location to be detected.');
        }
    });

    const gpsBtn = document.getElementById('gpsBtn');
    gpsBtn.addEventListener('click', function () {
        this.classList.add('loading');
        getUserLocation(function () {
            gpsBtn.classList.remove('loading');
        });
    });

    const searchInput = document.getElementById('searchInput');
    let searchTimeout;
    let searchResultsContainer = null;

    searchInput.addEventListener('input', function (e) {
        const query = e.target.value.trim();
        clearTimeout(searchTimeout);

        if (searchResultsContainer) {
            searchResultsContainer.remove();
            searchResultsContainer = null;
        }

        if (query.length > 2) {
            searchTimeout = setTimeout(function () {
                searchLocation(query).then(function (results) {
                    if (results.length > 0) {
                        showSearchResults(results);
                    }
                });
            }, 500);
        }
    });

    searchInput.addEventListener('keypress', function (e) {
        if (e.key === 'Enter') {
            const query = e.target.value.trim();
            if (query.length > 0) {
                searchLocation(query).then(function (results) {
                    if (results.length > 0) {
                        const result = results[0];
                        updateDestination(result.lat, result.lon, result.name);
                        map.setView([result.lat, result.lon], 15);
                        if (searchResultsContainer) {
                            searchResultsContainer.remove();
                            searchResultsContainer = null;
                        }
                        searchInput.value = result.name;
                    }
                });
            }
        }
    });

    function showSearchResults(results) {
        if (searchResultsContainer) searchResultsContainer.remove();

        searchResultsContainer = document.createElement('div');
        searchResultsContainer.className = 'search-results active';

        const searchBox = document.querySelector('.search-box');
        searchBox.style.position = 'relative';

        results.forEach(function (result) {
            const item = document.createElement('div');
            item.className = 'search-result-item';
            item.innerHTML = `
                <div class="result-icon"><i class="fa fa-location-dot"></i></div>
                <div style="flex:1; min-width:0;">
                    <div class="result-name">${result.name}</div>
                    <div class="result-address">${result.address}</div>
                </div>
            `;
            item.onclick = function () {
                updateDestination(result.lat, result.lon, result.name);
                map.setView([result.lat, result.lon], 15);
                searchInput.value = result.name;
                if (searchResultsContainer) {
                    searchResultsContainer.remove();
                    searchResultsContainer = null;
                }
            };
            searchResultsContainer.appendChild(item);
        });

        searchBox.appendChild(searchResultsContainer);

        setTimeout(function () {
            document.addEventListener('click', function closeResults(e) {
                if (!searchBox.contains(e.target)) {
                    if (searchResultsContainer) {
                        searchResultsContainer.remove();
                        searchResultsContainer = null;
                    }
                    document.removeEventListener('click', closeResults);
                }
            });
        }, 100);
    }
}

// ============ USER LOCATION ============
function getUserLocation(callback) {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            function (position) {
                userLocation = {
                    lat: position.coords.latitude,
                    lon: position.coords.longitude
                };
                addUserMarker(userLocation.lat, userLocation.lon);

                if (destinationCoords) {
                    map.fitBounds(
                        [[userLocation.lat, userLocation.lon],
                         [destinationCoords.lat, destinationCoords.lon]],
                        { padding: [40, 40], maxZoom: 13 }
                    );
                }

                if (callback) callback();
            },
            function (error) {
                console.warn('Geolocation error:', error);
                if (!userMarker && userLocation) {
                    addUserMarker(userLocation.lat, userLocation.lon);
                }
                if (callback) callback();
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    } else {
        if (!userMarker && userLocation) {
            addUserMarker(userLocation.lat, userLocation.lon);
        }
        if (callback) callback();
    }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const earthRadiusKm = 6371;
    const latitudeChange = (lat2 - lat1) * Math.PI / 180;
    const longitudeChange = (lon2 - lon1) * Math.PI / 180;
    const latitude1 = lat1 * Math.PI / 180;
    const latitude2 = lat2 * Math.PI / 180;
    const haversine = Math.sin(latitudeChange / 2) ** 2 +
        Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeChange / 2) ** 2;

    return earthRadiusKm * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

// ============ RESPONSIVE HANDLING ============
let resizeTimeout;
window.addEventListener('resize', function () {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(function () {
        if (map) map.invalidateSize();
    }, 250);
});