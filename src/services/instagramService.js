const axios = require('axios');
const cheerio = require('cheerio');

class InstagramService {
  async extractLocation(instagramUrl) {
    try {
      // Validate Instagram URL
      if (!this.isValidInstagramUrl(instagramUrl)) {
        throw new Error('Invalid Instagram URL');
      }

      // Extract post data
      const postData = await this.scrapeInstagramPost(instagramUrl);
      
      // Extract location information
      const location = this.parseLocationFromPost(postData);
      
      return location;
    } catch (error) {
      console.error('Error in extractLocation:', error);
      throw error;
    }
  }

  isValidInstagramUrl(url) {
    const instagramRegex = /^https?:\/\/(www\.)?instagram\.com\/(p|reel)\/[A-Za-z0-9_-]+\/?/;
    return instagramRegex.test(url);
  }

  async scrapeInstagramPost(url) {
    try {
      // Add headers to mimic a real browser
      const headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive',
      };

      const response = await axios.get(url, { headers });
      return response.data;
    } catch (error) {
      console.error('Error scraping Instagram post:', error);
      throw new Error('Failed to fetch Instagram post data');
    }
  }

  parseLocationFromPost(html) {
    const $ = cheerio.load(html);
    
    // Try multiple methods to extract location
    let location = null;

    // Method 1: Look for location in meta tags
    const locationMeta = $('meta[property="place:location:latitude"]').attr('content');
    const latitudeMeta = $('meta[property="place:location:latitude"]').attr('content');
    const longitudeMeta = $('meta[property="place:location:longitude"]').attr('content');
    
    if (latitudeMeta && longitudeMeta) {
      location = {
        type: 'coordinates',
        latitude: parseFloat(latitudeMeta),
        longitude: parseFloat(longitudeMeta)
      };
    }

    // Method 2: Look for location in JSON-LD structured data
    if (!location) {
      $('script[type="application/ld+json"]').each((i, elem) => {
        try {
          const jsonData = JSON.parse($(elem).html());
          if (jsonData.location || jsonData.contentLocation) {
            const loc = jsonData.location || jsonData.contentLocation;
            if (loc.geo) {
              location = {
                type: 'coordinates',
                latitude: parseFloat(loc.geo.latitude),
                longitude: parseFloat(loc.geo.longitude),
                name: loc.name || null
              };
            }
          }
        } catch (e) {
          // Continue to next script tag
        }
      });
    }

    // Method 3: Look for location text in the page
    if (!location) {
      // Look for location links or text patterns
      const locationText = $('a[href*="/explore/locations/"]').first().text().trim();
      if (locationText) {
        location = {
          type: 'name',
          name: locationText
        };
      }
    }

    // Method 4: Extract from page title or description
    if (!location) {
      const pageTitle = $('title').text();
      const description = $('meta[name="description"]').attr('content');
      
      // Simple pattern matching for location indicators
      const locationPatterns = [
        /at\s+([^•]+)/i,
        /in\s+([^•]+)/i,
        /@\s*([^•]+)/i
      ];

      for (const pattern of locationPatterns) {
        const match = (pageTitle + ' ' + description).match(pattern);
        if (match && match[1]) {
          location = {
            type: 'name',
            name: match[1].trim()
          };
          break;
        }
      }
    }

    if (!location) {
      throw new Error('No location information found in Instagram post');
    }

    return location;
  }
}

module.exports = new InstagramService();