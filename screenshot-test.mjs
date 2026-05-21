import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const screenshotsDir = path.join(__dirname, '..', 'screenshots');
const reportPath = path.join(screenshotsDir, 'report.json');

// Ensure screenshots directory exists
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

// Device configurations (viewport sizes)
const devices = [
  {
    name: 'desktop-large',
    width: 1920,
    height: 1080,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  },
  {
    name: 'desktop-medium',
    width: 1440,
    height: 900,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  },
  {
    name: 'desktop-small',
    width: 1280,
    height: 800,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
  },
  {
    name: 'tablet-landscape',
    width: 1024,
    height: 768,
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  },
  {
    name: 'tablet-portrait',
    width: 768,
    height: 1024,
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  },
  {
    name: 'mobile-landscape',
    width: 896,
    height: 414,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  },
  {
    name: 'mobile-large',
    width: 414,
    height: 896,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  },
  {
    name: 'mobile-medium',
    width: 375,
    height: 812,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  },
  {
    name: 'mobile-small',
    width: 320,
    height: 568,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15'
  }
];

const pages = [
  { name: 'landing', url: 'http://localhost:3000/index.html', file: 'index.html' },
  { name: 'login', url: 'http://localhost:3000/login.html', file: 'login.html' },
  { name: 'signup', url: 'http://localhost:3000/signup.html', file: 'signup.html' },
  { name: 'dashboard', url: 'http://localhost:3000/dashboard.html', file: 'dashboard.html' },
  { name: 'profile', url: 'http://localhost:3000/profile.html', file: 'profile.html' },
  { name: 'admin', url: 'http://localhost:3000/admin.html', file: 'admin.html' }
];

const results = [];

async function runTests() {
  console.log('🚀 Launching Playwright Chromium browser...\n');
  
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const context = await browser.newContext({
    deviceScaleFactor: 2,
    locale: 'en-US'
  });

  const page = await context.newPage();
  page.setDefaultTimeout(15000);

  for (const device of devices) {
    console.log(`📱 Testing: ${device.name} (${device.width}x${device.height})`);
    
    for (const site of pages) {
      try {
        await page.setViewportSize({ width: device.width, height: device.height });
        
        console.log(`   → Loading ${site.file}...`);
        await page.goto(site.url, { 
          waitUntil: 'networkidle',
          timeout: 15000 
        });
        
        // Wait a bit for animations to settle
        await page.waitForTimeout(1500);

        const filename = `${device.name}_${site.name}.png`;
        const filepath = path.join(screenshotsDir, filename);
        
        // Full page screenshot
        await page.screenshot({ 
          path: filepath,
          fullPage: true 
        });

        // Also capture viewport-only screenshot
        const viewportFilename = `${device.name}_${site.name}_viewport.png`;
        const viewportFilepath = path.join(screenshotsDir, viewportFilename);
        await page.screenshot({ 
          path: viewportFilepath,
          fullPage: false 
        });

        // Check for layout issues
        const layoutIssues = await page.evaluate(() => {
          const issues = [];
          const body = document.body;
          
          // Check for horizontal overflow
          if (body.scrollWidth > body.clientWidth + 5) {
            issues.push(`Horizontal overflow detected: scrollWidth=${body.scrollWidth}, clientWidth=${body.clientWidth}`);
          }

          // Check for overlapping elements
          const allElements = document.querySelectorAll('*');
          for (const el of allElements) {
            const rect = el.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) continue;
            
            const style = window.getComputedStyle(el);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            
            // Check if element extends beyond viewport
            if (rect.right > window.innerWidth + 2) {
              const tag = el.tagName.toLowerCase();
              const id = el.id ? `#${el.id}` : '';
              const cls = el.className ? `.${el.className.split(' ')[0]}` : '';
              issues.push(`Element extends beyond viewport: <${tag}${id}${cls}> right=${Math.round(rect.right)} > viewport=${window.innerWidth}`);
            }
          }
          
          return issues.slice(0, 10); // Limit to 10 issues
        });

        results.push({
          device: device.name,
          page: site.name,
          file: site.file,
          viewport: `${device.width}x${device.height}`,
          screenshot: filename,
          layoutIssues: layoutIssues.length > 0 ? layoutIssues : 'none'
        });

        if (layoutIssues.length > 0) {
          console.log(`   ⚠️  ${layoutIssues.length} layout issue(s) found`);
          layoutIssues.forEach(issue => console.log(`      → ${issue}`));
        } else {
          console.log(`   ✅ Screenshot saved: ${filename}`);
        }

      } catch (err) {
        console.log(`   ❌ Error: ${err.message}`);
        results.push({
          device: device.name,
          page: site.name,
          file: site.file,
          viewport: `${device.width}x${device.height}`,
          screenshot: null,
          layoutIssues: [`Error: ${err.message}`]
        });
      }
    }
    console.log(''); // blank line between devices
  }

  await browser.close();

  // Generate report
  const report = {
    timestamp: new Date().toISOString(),
    summary: {
      totalTests: results.length,
      passed: results.filter(r => r.layoutIssues === 'none' || r.layoutIssues.length === 0).length,
      failed: results.filter(r => r.layoutIssues !== 'none' && r.layoutIssues.length > 0).length,
      errors: results.filter(r => r.layoutIssues === 'none' && !r.screenshot).length
    },
    breakpointsCovered: [...new Set(results.map(r => r.device))],
    pagesCovered: [...new Set(results.map(r => r.page))],
    details: results
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  
  console.log('📊 Report saved to:', reportPath);
  console.log('\n═══════════════════════════════════════');
  console.log('           TEST SUMMARY');
  console.log('═══════════════════════════════════════');
  console.log(`   Total Tests:   ${report.summary.totalTests}`);
  console.log(`   Passed:        ${report.summary.passed}`);
  console.log(`   Layout Issues: ${report.summary.failed}`);
  console.log(`   Errors:        ${report.summary.errors}`);
  console.log('═══════════════════════════════════════\n');
}

runTests().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});