const axios = require('axios');

class RoutePlannerService {
  constructor() {
    this.googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.baseUrl = 'https://maps.googleapis.com/maps/api';
  }

  async planOptimalRoute(locations, startLocation = null, travelMode = 'driving') {
    try {
      console.log('Planning route for locations:', locations);
      console.log('Starting location:', startLocation);

      // Convert location names to coordinates if needed
      const coordinates = await this.convertLocationsToCoordinates(locations);
      console.log('Converted coordinates:', coordinates);

      // Hotel/starting location is required for closed loop
      let hotelLocation;
      if (startLocation) {
        hotelLocation = await this.geocodeLocation(startLocation);
        console.log('Hotel location geocoded:', hotelLocation);
      } else {
        throw new Error('Starting location (hotel) is required for round trip planning');
      }

      // Calculate optimal closed route (TSP with return to origin)
      const optimizedRoute = await this.calculateClosedRoute(coordinates, hotelLocation, travelMode);

      return optimizedRoute;
    } catch (error) {
      console.error('Error planning route:', error);
      throw error;
    }
  }

  async convertLocationsToCoordinates(locations) {
    const coordinates = [];

    for (const location of locations) {
      if (location.type === 'coordinates') {
        coordinates.push({
          lat: location.latitude,
          lng: location.longitude,
          name: location.name || `${location.latitude}, ${location.longitude}`
        });
      } else if (location.type === 'name') {
        const coords = await this.geocodeLocation(location.name);
        coordinates.push({
          ...coords,
          name: location.name
        });
      }
    }

    return coordinates;
  }

  async geocodeLocation(locationName) {
    try {
      const response = await axios.get(`${this.baseUrl}/geocode/json`, {
        params: {
          address: locationName,
          key: this.googleMapsApiKey
        }
      });

      if (response.data.status !== 'OK' || response.data.results.length === 0) {
        throw new Error(`Could not geocode location: ${locationName}`);
      }

      const result = response.data.results[0];
      return {
        lat: result.geometry.location.lat,
        lng: result.geometry.location.lng,
        formatted_address: result.formatted_address
      };
    } catch (error) {
      console.error('Geocoding error:', error);
      throw error;
    }
  }

  async calculateClosedRoute(destinations, hotelLocation, travelMode) {
    if (destinations.length === 0) {
      throw new Error('At least one destination is required');
    }

    if (destinations.length === 1) {
      // Simple round trip: hotel -> destination -> hotel
      return await this.getSimpleRoundTrip(hotelLocation, destinations[0], travelMode);
    }

    // For public transit with multiple destinations, create individual routes
    if (travelMode === 'transit') {
      console.log('Creating individual public transit routes for', destinations.length, 'destinations');
      return await this.getMultiStopTransitRoute(destinations, hotelLocation);
    }

    // For other modes, solve TSP with return to origin
    console.log('Solving TSP for', destinations.length, 'destinations');
    const optimizedOrder = await this.closedTSPNearestNeighbor(destinations, hotelLocation, travelMode);
    console.log('Optimized order:', optimizedOrder.map(loc => loc.name));

    // Get detailed route information for closed loop
    const routeDetails = await this.getClosedRouteDetails(optimizedOrder, hotelLocation, travelMode);

    return routeDetails;
  }

  async closedTSPNearestNeighbor(destinations, hotelLocation, travelMode) {
    console.log('Starting TSP algorithm with', destinations.length, 'destinations');

    // Start from hotel, visit all destinations, return to hotel
    const unvisited = [...destinations];
    const route = [hotelLocation]; // Start at hotel

    while (unvisited.length > 0) {
      const current = route[route.length - 1];
      let nearest = null;
      let shortestDistance = Infinity;
      let nearestIndex = -1;

      console.log(`Finding nearest to ${current.name || 'Hotel'} from ${unvisited.length} remaining destinations`);

      // Find nearest unvisited destination
      for (let i = 0; i < unvisited.length; i++) {
        try {
          const distance = await this.getDistance(current, unvisited[i], travelMode);
          console.log(`Distance to ${unvisited[i].name}: ${distance}m`);

          if (distance < shortestDistance) {
            shortestDistance = distance;
            nearest = unvisited[i];
            nearestIndex = i;
          }
        } catch (error) {
          console.error(`Error calculating distance to ${unvisited[i].name}:`, error);
          // Use straight-line distance as fallback
          const fallbackDistance = this.calculateStraightLineDistance(current, unvisited[i]);
          if (fallbackDistance < shortestDistance) {
            shortestDistance = fallbackDistance;
            nearest = unvisited[i];
            nearestIndex = i;
          }
        }
      }

      if (nearest) {
        console.log(`Selected nearest: ${nearest.name} (${shortestDistance}m)`);
        route.push(nearest);
        unvisited.splice(nearestIndex, 1);
      } else {
        console.error('No nearest destination found - this should not happen');
        break;
      }
    }

    // Close the loop - return to hotel
    route.push(hotelLocation);

    console.log('Final route order:', route.map(loc => loc.name || 'Hotel'));
    return route;
  }

  async getDistance(origin, destination, travelMode) {
    try {
      const response = await axios.get(`${this.baseUrl}/distancematrix/json`, {
        params: {
          origins: `${origin.lat},${origin.lng}`,
          destinations: `${destination.lat},${destination.lng}`,
          mode: travelMode,
          key: this.googleMapsApiKey
        }
      });

      if (response.data.status === 'OK' && response.data.rows[0].elements[0].status === 'OK') {
        return response.data.rows[0].elements[0].distance.value; // Distance in meters
      }

      // Fallback to straight-line distance
      return this.calculateStraightLineDistance(origin, destination);
    } catch (error) {
      console.error('Distance calculation error:', error);
      return this.calculateStraightLineDistance(origin, destination);
    }
  }

  calculateStraightLineDistance(origin, destination) {
    const R = 6371000; // Earth's radius in meters
    const lat1Rad = origin.lat * Math.PI / 180;
    const lat2Rad = destination.lat * Math.PI / 180;
    const deltaLatRad = (destination.lat - origin.lat) * Math.PI / 180;
    const deltaLngRad = (destination.lng - origin.lng) * Math.PI / 180;

    const a = Math.sin(deltaLatRad / 2) * Math.sin(deltaLatRad / 2) +
      Math.cos(lat1Rad) * Math.cos(lat2Rad) *
      Math.sin(deltaLngRad / 2) * Math.sin(deltaLngRad / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  async getClosedRouteDetails(coordinates, hotelLocation, travelMode) {
    try {
      console.log('Planning route with coordinates:', coordinates);
      console.log('Hotel location:', hotelLocation);

      // For closed route: hotel -> destinations -> hotel
      // Waypoints are all destinations (excluding start and end hotel)
      const waypoints = coordinates.slice(1, -1).map(coord => {
        const lat = coord.lat || coord.latitude;
        const lng = coord.lng || coord.longitude;
        if (!lat || !lng) {
          throw new Error(`Invalid coordinates for ${coord.name}: lat=${lat}, lng=${lng}`);
        }
        return `${lat},${lng}`;
      }).join('|');

      const originLat = hotelLocation.lat || hotelLocation.latitude;
      const originLng = hotelLocation.lng || hotelLocation.longitude;

      if (!originLat || !originLng) {
        throw new Error(`Invalid hotel coordinates: lat=${originLat}, lng=${originLng}`);
      }

      console.log('Waypoints:', waypoints);
      console.log('Origin:', `${originLat},${originLng}`);

      let params = {
        origin: `${originLat},${originLng}`,
        destination: `${originLat},${originLng}`, // Return to hotel
        mode: travelMode,
        key: this.googleMapsApiKey
      };

      // Add waypoints for multi-stop route
      if (waypoints) {
        params.waypoints = waypoints;

        // For transit mode with multiple waypoints, fall back to driving
        if (travelMode === 'transit' && coordinates.length > 2) {
          console.log('Transit mode with multiple stops - falling back to driving mode');
          params.mode = 'driving';
        }
      }

      console.log('Google Directions API params:', params);

      const response = await axios.get(`${this.baseUrl}/directions/json`, {
        params: params
      });

      console.log('Google Directions API response status:', response.data.status);

      if (response.data.status !== 'OK') {
        console.error('Google Directions API error:', response.data);
        throw new Error(`Google Directions API error: ${response.data.status} - ${response.data.error_message || 'Unknown error'}`);
      }

      const route = response.data.routes[0];
      return {
        locations: coordinates,
        isClosedLoop: true,
        hotelLocation: hotelLocation,
        totalDistance: route.legs.reduce((sum, leg) => sum + leg.distance.value, 0),
        totalDuration: route.legs.reduce((sum, leg) => sum + leg.duration.value, 0),
        legs: route.legs.map((leg, index) => ({
          from: coordinates[index].name || coordinates[index].formatted_address || 'Hotel',
          to: coordinates[index + 1].name || coordinates[index + 1].formatted_address || 'Hotel',
          distance: leg.distance,
          duration: leg.duration,
          steps: leg.steps
        })),
        polyline: route.overview_polyline.points
      };
    } catch (error) {
      console.error('Route calculation error:', error);
      throw error;
    }
  }

  async getMultiStopTransitRoute(destinations, hotelLocation) {
    try {
      console.log('Planning multi-stop transit route');

      // Create optimal order using straight-line distance (since transit routing is complex)
      const optimizedOrder = await this.optimizeTransitOrder(destinations, hotelLocation);
      console.log('Optimized transit order:', optimizedOrder.map(loc => loc.name));

      // Get individual transit routes between each pair of locations
      const transitLegs = [];
      let totalDistance = 0;
      let totalDuration = 0;

      // Route from hotel to first destination
      const firstLeg = await this.getSingleTransitRoute(hotelLocation, optimizedOrder[0]);
      transitLegs.push({
        from: 'Hotel',
        to: optimizedOrder[0].name || optimizedOrder[0].formatted_address,
        ...firstLeg,
        legIndex: 0
      });
      totalDistance += firstLeg.distance?.value || 0;
      totalDuration += firstLeg.duration?.value || 0;

      // Routes between destinations
      for (let i = 0; i < optimizedOrder.length - 1; i++) {
        const leg = await this.getSingleTransitRoute(optimizedOrder[i], optimizedOrder[i + 1]);
        transitLegs.push({
          from: optimizedOrder[i].name || optimizedOrder[i].formatted_address,
          to: optimizedOrder[i + 1].name || optimizedOrder[i + 1].formatted_address,
          ...leg,
          legIndex: i + 1
        });
        totalDistance += leg.distance?.value || 0;
        totalDuration += leg.duration?.value || 0;
      }

      // Route from last destination back to hotel
      const lastLeg = await this.getSingleTransitRoute(optimizedOrder[optimizedOrder.length - 1], hotelLocation);
      transitLegs.push({
        from: optimizedOrder[optimizedOrder.length - 1].name || optimizedOrder[optimizedOrder.length - 1].formatted_address,
        to: 'Hotel',
        ...lastLeg,
        legIndex: optimizedOrder.length
      });
      totalDistance += lastLeg.distance?.value || 0;
      totalDuration += lastLeg.duration?.value || 0;

      return {
        locations: [hotelLocation, ...optimizedOrder, hotelLocation],
        isClosedLoop: true,
        isTransit: true,
        isMultiStop: true,
        hotelLocation: hotelLocation,
        totalDistance: totalDistance,
        totalDuration: totalDuration,
        legs: transitLegs,
        transitNote: 'Multi-stop public transit route. Each leg shows detailed transit instructions.'
      };

    } catch (error) {
      console.error('Multi-stop transit route error:', error);
      throw error;
    }
  }

  async optimizeTransitOrder(destinations, hotelLocation) {
    // For transit, use a simpler optimization based on straight-line distance
    // since transit routing is more complex and time-consuming
    const unvisited = [...destinations];
    const route = [];
    let current = hotelLocation;

    while (unvisited.length > 0) {
      let nearest = null;
      let shortestDistance = Infinity;
      let nearestIndex = -1;

      for (let i = 0; i < unvisited.length; i++) {
        const distance = this.calculateStraightLineDistance(current, unvisited[i]);
        if (distance < shortestDistance) {
          shortestDistance = distance;
          nearest = unvisited[i];
          nearestIndex = i;
        }
      }

      route.push(nearest);
      unvisited.splice(nearestIndex, 1);
      current = nearest;
    }

    return route;
  }

  async getSingleTransitRoute(origin, destination) {
    try {
      const originLat = origin.lat || origin.latitude;
      const originLng = origin.lng || origin.longitude;
      const destLat = destination.lat || destination.latitude;
      const destLng = destination.lng || destination.longitude;

      const response = await axios.get(`${this.baseUrl}/directions/json`, {
        params: {
          origin: `${originLat},${originLng}`,
          destination: `${destLat},${destLng}`,
          mode: 'transit',
          key: this.googleMapsApiKey
        }
      });

      if (response.data.status !== 'OK') {
        console.warn(`Transit route failed: ${response.data.status}, falling back to walking`);
        // Fallback to walking if transit is not available
        const walkingResponse = await axios.get(`${this.baseUrl}/directions/json`, {
          params: {
            origin: `${originLat},${originLng}`,
            destination: `${destLat},${destLng}`,
            mode: 'walking',
            key: this.googleMapsApiKey
          }
        });

        if (walkingResponse.data.status === 'OK') {
          const route = walkingResponse.data.routes[0];
          return {
            distance: route.legs[0].distance,
            duration: route.legs[0].duration,
            steps: route.legs[0].steps,
            polyline: route.overview_polyline.points,
            fallbackMode: 'walking'
          };
        } else {
          throw new Error('No route available');
        }
      }

      const route = response.data.routes[0];
      return {
        distance: route.legs[0].distance,
        duration: route.legs[0].duration,
        steps: route.legs[0].steps,
        polyline: route.overview_polyline.points
      };

    } catch (error) {
      console.error('Single transit route error:', error);
      throw error;
    }
  }

  async getTransitRoute(hotelLocation, destination, travelMode) {
    try {
      // Transit doesn't support round trips, so just do one-way
      const response = await axios.get(`${this.baseUrl}/directions/json`, {
        params: {
          origin: `${hotelLocation.lat || hotelLocation.latitude},${hotelLocation.lng || hotelLocation.longitude}`,
          destination: `${destination.lat || destination.latitude},${destination.lng || destination.longitude}`,
          mode: travelMode,
          key: this.googleMapsApiKey
        }
      });

      if (response.data.status !== 'OK') {
        throw new Error('Failed to get transit directions');
      }

      const route = response.data.routes[0];
      return {
        locations: [hotelLocation, destination],
        isClosedLoop: false,
        isTransit: true,
        hotelLocation: hotelLocation,
        totalDistance: route.legs[0].distance.value,
        totalDuration: route.legs[0].duration.value,
        legs: [{
          from: 'Hotel',
          to: destination.name || destination.formatted_address,
          distance: route.legs[0].distance,
          duration: route.legs[0].duration,
          steps: route.legs[0].steps
        }],
        polyline: route.overview_polyline.points,
        transitNote: 'Transit routes are one-way only. Plan your return trip separately.'
      };
    } catch (error) {
      console.error('Transit route error:', error);
      throw error;
    }
  }

  async getSimpleRoundTrip(hotelLocation, destination, travelMode) {
    try {
      // Simple round trip: hotel -> destination -> hotel
      const response = await axios.get(`${this.baseUrl}/directions/json`, {
        params: {
          origin: `${hotelLocation.lat},${hotelLocation.lng}`,
          destination: `${hotelLocation.lat},${hotelLocation.lng}`,
          waypoints: `${destination.lat},${destination.lng}`,
          mode: travelMode,
          key: this.googleMapsApiKey
        }
      });

      if (response.data.status !== 'OK') {
        throw new Error('Failed to get round trip directions');
      }

      const route = response.data.routes[0];
      return {
        locations: [hotelLocation, destination, hotelLocation],
        isClosedLoop: true,
        hotelLocation: hotelLocation,
        totalDistance: route.legs.reduce((sum, leg) => sum + leg.distance.value, 0),
        totalDuration: route.legs.reduce((sum, leg) => sum + leg.duration.value, 0),
        legs: route.legs.map((leg, index) => ({
          from: index === 0 ? 'Hotel' : (destination.name || destination.formatted_address),
          to: index === 0 ? (destination.name || destination.formatted_address) : 'Hotel',
          distance: leg.distance,
          duration: leg.duration,
          steps: leg.steps
        })),
        polyline: route.overview_polyline.points
      };
    } catch (error) {
      console.error('Simple round trip error:', error);
      throw error;
    }
  }

  async getDirectRoute(coordinates, travelMode) {
    if (coordinates.length < 2) {
      throw new Error('At least 2 locations required for route planning');
    }

    const origin = coordinates[0];
    const destination = coordinates[coordinates.length - 1];

    return await this.getTravelInfo(
      `${origin.lat},${origin.lng}`,
      `${destination.lat},${destination.lng}`,
      travelMode
    );
  }

  async getTravelInfo(origin, destination, travelMode = 'driving') {
    try {
      const response = await axios.get(`${this.baseUrl}/directions/json`, {
        params: {
          origin,
          destination,
          mode: travelMode,
          key: this.googleMapsApiKey
        }
      });

      if (response.data.status !== 'OK') {
        throw new Error('Failed to get travel information');
      }

      const route = response.data.routes[0];
      const leg = route.legs[0];

      return {
        distance: leg.distance,
        duration: leg.duration,
        steps: leg.steps,
        polyline: route.overview_polyline.points
      };
    } catch (error) {
      console.error('Travel info error:', error);
      throw error;
    }
  }
}

module.exports = new RoutePlannerService();