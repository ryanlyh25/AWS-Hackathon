# 🗺️ Instagram Travel Planner

A smart web application that extracts locations from Instagram posts and creates optimized public transport itineraries with detailed timing and route information.

## ✨ Features

### 📸 Instagram Integration
- Extract location data from Instagram post URLs
- Support for both coordinates and location names
- Automatic validation and geocoding

### 🚌 Smart Public Transport Planning
- **Multi-stop route optimization** using TSP algorithm
- **Detailed transit instructions** with bus numbers, subway lines, and stop names
- **Time-based itinerary** with arrival/departure times and stay durations
- **Multiple travel modes:** Public Transit (recommended), Walking, Driving, Bicycling

### ⏰ Advanced Time Planning
- Set trip start time
- Configure stay duration for each location
- Custom stay times for individual spots
- Complete timed itinerary with schedules

### 🎯 Interactive Features
- **Google Places Autocomplete** for easy location input
- **Interactive map selection** for precise hotel/starting point
- **Distance validation** with warnings for far locations
- **Real-time route visualization**

## 🚀 Quick Start

### 1. Installation
```bash
git clone https://github.com/yourusername/instagram-travel-planner.git
cd instagram-travel-planner
npm install
```

### 2. Environment Setup
```bash
cp .env.example .env
```

Edit `.env` and add your Google Maps API key:
```env
GOOGLE_MAPS_API_KEY=your_actual_google_maps_api_key
PORT=3000
```

### 3. Google Maps API Setup
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable these APIs:
   - **Maps JavaScript API**
   - **Places API**
   - **Geocoding API**
   - **Directions API**
   - **Distance Matrix API**
4. Create credentials (API Key)
5. (Optional) Restrict API key to your domain

### 4. Run the Application
```bash
npm start
```

Visit `http://localhost:3000` in your browser.

## 📱 How to Use

### Step 1: Add Destinations
- **Manual Entry:** Type location names with autocomplete suggestions
- **Instagram Posts:** Paste Instagram URLs to extract locations
- **Map Selection:** Click on map to select your hotel/starting point

### Step 2: Configure Time Settings
- Set your trip start time
- Choose default stay duration (15-480 minutes)
- Optionally set custom stay times for each location

### Step 3: Plan Your Route
- Select travel mode (Public Transit recommended)
- Click "Plan Timed Itinerary"
- Get detailed route with:
  - **Bus/subway route numbers**
  - **Boarding and exit stops**
  - **Arrival/departure times**
  - **Stay durations**
  - **Step-by-step directions**

## 🏗️ Architecture

### Backend (Node.js + Express)
- **Instagram Service:** Web scraping for location extraction
- **Route Planner Service:** TSP optimization and Google Maps integration
- **API Endpoints:** RESTful services for frontend communication

### Frontend (Vanilla JavaScript)
- **Interactive UI:** Responsive design with tabs and forms
- **Google Maps Integration:** Places autocomplete and map selection
- **Time Management:** Dynamic itinerary calculation and display

### APIs Used
- **Google Maps Geocoding API:** Location validation and coordinates
- **Google Maps Directions API:** Route planning and transit details
- **Google Maps Distance Matrix API:** Travel time calculations
- **Google Places API:** Location autocomplete

## 🚌 Transit Features

### Detailed Public Transport Information
- **Bus Routes:** "Bus 42", "Route 15A" with operator information
- **Subway Lines:** Color-coded lines with station names
- **Transfer Instructions:** Clear boarding and exit points
- **Timing:** Real-time departure and arrival schedules
- **Direction:** Headsign information (e.g., "towards Downtown")

### Multi-Modal Support
- **🚌 Bus:** Route numbers and stop names
- **🚇 Subway/Metro:** Line names and colors
- **🚆 Train:** Rail services and stations
- **🚋 Tram:** Light rail and streetcar
- **⛴️ Ferry:** Water transport options

## 🔧 API Endpoints

### Location Management
- `POST /api/extract-location` - Extract location from Instagram URL
- `POST /api/validate-location` - Validate and geocode location
- `GET /api/maps-key` - Get Google Maps API key for frontend

### Route Planning
- `POST /api/plan-route` - Generate optimized multi-stop route
- `POST /api/travel-info` - Get travel information between two points

## 🎯 Algorithm Details

### Route Optimization
1. **Location Validation:** Geocode all locations using Google Maps
2. **Distance Checking:** Warn about locations >500km apart
3. **TSP Solving:** Nearest neighbor algorithm for optimal visiting order
4. **Route Generation:** Google Directions API for detailed instructions

### Time Calculation
1. **Start Time:** User-defined trip start time
2. **Travel Time:** Real transit durations from Google Maps
3. **Stay Duration:** Configurable time at each location
4. **Itinerary:** Complete schedule with arrival/departure times

## 🛠️ Development

### Project Structure
```
├── src/
│   ├── index.js                 # Express server
│   └── services/
│       ├── instagramService.js  # Instagram scraping
│       └── routePlannerService.js # Route optimization
├── public/
│   ├── index.html              # Frontend UI
│   └── app.js                  # Frontend logic
├── package.json                # Dependencies
└── .env                       # Environment variables
```

### Tech Stack
- **Backend:** Node.js, Express, Axios, Cheerio
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **APIs:** Google Maps Platform
- **Algorithms:** Traveling Salesman Problem (TSP)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Google Maps Platform for comprehensive location and routing APIs
- Instagram for location data (used responsibly)
- Open source community for inspiration and tools

---

**Made with ❤️ for travelers who want to explore efficiently using public transport!**