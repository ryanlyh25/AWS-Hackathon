const express = require('express');
const cors = require('cors');
require('dotenv').config();

const instagramService = require('./services/instagramService');
const routePlannerService = require('./services/routePlannerService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Extract location from Instagram post
app.post('/api/extract-location', async (req, res) => {
  try {
    const { instagramUrl } = req.body;

    if (!instagramUrl) {
      return res.status(400).json({ error: 'Instagram URL is required' });
    }

    const location = await instagramService.extractLocation(instagramUrl);
    res.json({ location });
  } catch (error) {
    console.error('Error extracting location:', error);
    res.status(500).json({ error: 'Failed to extract location from Instagram post' });
  }
});

// Plan route for multiple locations
app.post('/api/plan-route', async (req, res) => {
  try {
    const { locations, startLocation, travelMode = 'driving' } = req.body;

    if (!locations || locations.length === 0) {
      return res.status(400).json({ error: 'Locations array is required' });
    }

    const route = await routePlannerService.planOptimalRoute(locations, startLocation, travelMode);
    res.json({ route });
  } catch (error) {
    console.error('Error planning route:', error);
    res.status(500).json({ error: 'Failed to plan route' });
  }
});

// Get travel time and distance between locations
app.post('/api/travel-info', async (req, res) => {
  try {
    const { origin, destination, travelMode = 'driving' } = req.body;

    const travelInfo = await routePlannerService.getTravelInfo(origin, destination, travelMode);
    res.json({ travelInfo });
  } catch (error) {
    console.error('Error getting travel info:', error);
    res.status(500).json({ error: 'Failed to get travel information' });
  }
});

// Get Google Maps API key for frontend
app.get('/api/maps-key', (req, res) => {
  res.json({ apiKey: process.env.GOOGLE_MAPS_API_KEY });
});

// Validate and geocode a location
app.post('/api/validate-location', async (req, res) => {
  try {
    const { locationName } = req.body;

    if (!locationName) {
      return res.status(400).json({ error: 'Location name is required' });
    }

    const geocodedLocation = await routePlannerService.geocodeLocation(locationName);
    res.json({
      location: {
        name: locationName,
        ...geocodedLocation,
        type: 'coordinates',
        latitude: geocodedLocation.lat,
        longitude: geocodedLocation.lng
      }
    });
  } catch (error) {
    console.error('Error validating location:', error);
    res.status(400).json({ error: `Could not find location: ${req.body.locationName}` });
  }
});

app.listen(PORT, () => {
  console.log(`Travel planner server running on port ${PORT}`);
});