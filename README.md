# Fireberry Field API Viewer

A Chrome extension that enhances Fireberry CRM by displaying API field names and picklist values directly in the UI.

**Created by Ido Kraicer**
- Email: idokraicer@gmail.com
- LinkedIn: https://www.linkedin.com/in/ido-kraicer/

## Partner access and customer environments

The extension popup now has two sections: **התחברות לסביבות** (partner login) and **שדות וערכי רשימות** (the existing field/picklist viewer).

1. Build and load `dist/` using the installation steps below.
2. Open the partner login section, save your Partner Email and Partner Password, and add customer environments using a name and Customer Username Email.
3. Click **כניסה** next to an environment. The extension reuses the current Fireberry tab, otherwise another open Fireberry tab, and creates a new tab only if none exists. It logs out every open Fireberry tab and moves the other tabs to Partner Access. Once their old CRM pages are replaced, the selected tab fills Partner Access and clicks Access once. If no Fireberry tab is open, the new tab logs out any lingering session before filling the form. If logout fails, times out, or returns an unexpected destination, no new credentials are submitted.

Partner settings and environments are local to this extension. Passwords default to `chrome.storage.session`, cleared on browser restart or extension reload/update/disable. Persistent local password storage is explicit opt-in and is **not an encrypted vault**. Credentials never use sync or the viewer's page-script messaging. Every environment login first logs out the shared Fireberry session across all tabs in the Chrome profile. Additional authentication must be completed manually. Logout also clears Fireberry site localStorage, matching its native logout, while leaving extension settings intact.

After connecting to a customer, the extension checks when partner access to that account expires. When 14 days or fewer are left, or the access has already expired, a small alert appears at the bottom left for 5 seconds on each page load. Closing it hides it until the next environment login. The check is one same-origin GET, so the browser attaches the Fireberry session cookie and the extension never reads or stores it. Fireberry does not document this endpoint. If the request fails, no alert is shown and the reason is written to the page console.

When upgrading an unpacked installation, keep the same extension folder and reload it at `chrome://extensions`. Settings from a separate Partner Launcher extension do not transfer automatically; configure them once inside this extension. Do not enter credentials in source files or chat.

For Claude-assisted installation: clone this repository into a permanent folder, run `bun install --frozen-lockfile` and `bun run build`, then load the `dist/` folder in Chrome (Developer mode → Load unpacked). Let the user enter their own credentials inside the popup.

Validation: `bun run test` runs mocked logout, login and tab-selection tests; `bun run build` runs strict TypeScript and the production Vite build. A real login in the combined extension still needs a manual check.

## Features

### 🏷️ Field API Name Display
- Shows API field names as inline badges next to field labels
- Properly styled to match Fireberry's UI
- Full-width layout with proper spacing

### 📋 Copy API Names
- One-click copy button (code brackets icon `< >`) on hover
- Visual feedback when copied (icon turns green)
- Appears instantly with no delay using MutationObserver

### 🗑️ Delete Custom Fields from the Page Editor
- Adds a separated **Delete Field** shortcut to Fireberry's page-layout editor
- Opens a searchable list of the current object's custom fields (`pcf...`)
- Shows each field's display name, API name, and type before selection
- Requires a clear yes/no confirmation before permanently deleting the field
- Uses Fireberry's own dependency checks and never removes fields from page layouts automatically
- If Fireberry returns `FIELD_IN_FORM`, explains that the field must first be removed from every page

### 🎯 Picklist Value Display
- Automatically displays underlying picklist option values
- Color-coded badges matching the option's configured color
- Smart contrast: dark text on light backgrounds, light text on dark backgrounds
- Skips empty options (value: 0, null, undefined)

### ⚡ Smart Performance
- Uses MutationObserver for instant updates when hovering
- Only processes visible fields
- Minimal performance impact

### 🎨 Seamless Integration
- Matches Fireberry's native button styling
- Circular hover effects on action buttons
- Respects Fireberry's color scheme and spacing

### 🔄 Toggle Control
- Enable/disable via popup without page reload
- Settings persist across browser sessions
- Clean removal of all badges when disabled

## Installation

### Development Setup

1. **Clone and install dependencies**
   ```bash
   cd ~/Developer/FireberryPicklistOptionViewer
   npm install
   ```

2. **Build the extension**
   ```bash
   npm run build
   ```

3. **Load in Chrome**
   - Open `chrome://extensions/`
   - Enable **Developer mode** (toggle in top right)
   - Click **Load unpacked**
   - Select the `dist` folder

4. **Pin the extension** (optional)
   - Click the puzzle piece icon in Chrome toolbar
   - Find "Fireberry Picklist Option Viewer"
   - Click the pin icon

## Usage

1. Navigate to app.fireberry.com
2. API field names appear automatically next to all field labels
3. Hover over any field to see action buttons including:
   - **< >** Copy API name (first button)
   - **Copy** Copy field content
   - **Edit** Edit field
4. Click the **< >** button to copy the API name to clipboard
5. Open picklist dropdowns to see the underlying values with color-coded badges
6. In the page-layout editor, use **Delete Field** to search for and safely delete an unused custom field
7. Use the extension popup to toggle features on/off

## How It Works

### Page Script Injection
The extension uses a page script (`pageScript.ts`) that runs in the main page context to:
- Access React's internal fiber properties on DOM elements
- Extract field metadata including API names
- Read picklist option values directly from React's component tree

### Field API Name Labeling
1. Finds all elements with `data-tid="field"`
2. Traverses React fiber to extract `field.fieldname`
3. Injects styled badge into the field's label row
4. Ensures proper width constraints for label/badge spacing

### Copy Button Injection
1. Listens for `mouseenter` events on field elements
2. Immediately checks for actions container (field's next sibling)
3. If not found, uses MutationObserver to detect when it appears
4. Injects custom copy button with SVG icon
5. Button matches Fireberry's native styling (24px, circular hover)

### Picklist Value Display
1. Watches for elements matching `[id*="react-select"][id*="-option-"]`
2. Extracts the option index from the element ID
3. Traverses React fiber to find the options array
4. Displays the `value` property with color-coded badge
5. Uses color contrast algorithm for readable text

### Smart Styling
- Parent containers set to `width: 100%` and `display: block`
- Label rows use flexbox with `space-between` for proper spacing
- Badges have `flex-shrink: 0` to prevent squashing
- Label wrappers have `flex: 1 1 auto` and `min-width: 0` to allow shrinking
- 8px gap between label and badge for breathing room

## Project Structure

```
FireberryPicklistOptionViewer/
├── public/
│   └── icons/
│       ├── icon.svg          # Source SVG (code brackets design)
│       ├── icon16.png        # 16x16 icon
│       ├── icon48.png        # 48x48 icon
│       └── icon128.png       # 128x128 icon
├── src/
│   ├── content/
│   │   ├── content.ts        # Content script (script injection)
│   │   └── pageScript.ts     # Page context script (main logic)
│   └── popup/
│       ├── Popup.tsx         # Popup UI component
│       ├── Popup.css         # Popup styles
│       └── main.tsx          # Popup entry point
├── dist/                     # Build output (load this in Chrome)
├── index.html                # Popup HTML
├── manifest.json             # Chrome extension manifest (MV3)
├── vite.config.ts            # Vite configuration with @crxjs
├── tsconfig.json             # TypeScript config
└── package.json
```

## Technical Details

### Technologies
- **Vite** - Fast build tool with HMR
- **React + TypeScript** - Popup UI
- **@crxjs/vite-plugin** - Chrome extension development
- **Manifest V3** - Required for Chrome Web Store

### Browser Compatibility
- Chrome/Chromium browsers (Manifest V3)
- Tested on Chrome 120+

### Permissions
- `storage` - Persist on/off state
- `activeTab` - Inject scripts into active tab
- Host permission for `https://app.fireberry.com/*`

## Customization

### Change Badge Colors
Edit badge styles in `src/content/pageScript.ts`:

```typescript
// API name badge
badge.style.cssText = 'padding: 1px 6px; background: #f0f0f0; color: #666; ...';

// Picklist value badge (uses option color or defaults to gray)
const bgColor = (!rawColor || isBlack) ? '#e0e0e0' : rawColor;
```

### Adjust Button Styling
Modify the copy button in `addCopyButton()` function:

```typescript
copyButton.style.cssText =
  'width: 24px; height: 24px; border-radius: 50%; ...';
```

## Development

```bash
# Install dependencies
npm install

# Development mode with HMR
npm run dev

# Production build
npm run build

# Build and reload extension
npm run build && # reload in chrome://extensions/
```

## Troubleshooting

**API names not showing**
- Hard refresh the page (Cmd/Ctrl + Shift + R)
- Check that extension is enabled in popup

**Copy button not appearing**
- Make sure you're hovering over the field
- Check browser console for errors

**Picklist values not showing**
- Ensure the dropdown is open (options only render when visible)
- Check that the extension is enabled

**Styling looks off**
- Clear browser cache
- Reload the extension in chrome://extensions/

## Contributing

This is a personal tool, but suggestions are welcome! Contact me via:
- Email: idokraicer@gmail.com
- LinkedIn: https://www.linkedin.com/in/ido-kraicer/

## License

MIT

## 1.2.0 — יצירה ועריכת שדות מתוך הרשומה

- אייקון ליד תפריט הרשומה פותח יצירת שדה עבור סוג האובייקט הנוכחי.
- גלגל שיניים ליד פעולות השדה פותח את הגדרות השדה, בנפרד מעריכת הערך שלו.
- החלוניות המקוריות של Fireberry נפתחות מעל הרשומה, ללא מעבר עמוד או כרטיסייה. הרשאות יצירה ועריכה נאכפות בידי Fireberry.
- עורך האובייקט הנוכחי נטען ברקע רק כשמרחפים מעל אחד האייקונים, ומשמש שוב ביצירה ובעריכה. בזמן הכנת הטופס מופיע שלד עם כפתור סגירה; מסך ההגדרות הפנימי מוסתר.
- X, ביטול ו־Escape (כשאין רשימה נפתחת פתוחה) סוגרים מיד את השכבה ומנקים את הטיוטה דרך הסגירה המקורית. חלוניות פנימיות שומרות על פעולת הסגירה העצמאית שלהן.
- מעבר לאובייקט אחר מחליף את העורך המוכן. כיבוי מתג התוסף משחרר אותו. לא נוספו הרשאות או תלויות.

לאחר עדכון הקבצים, לחצו **Reload** בתוסף ב־`chrome://extensions` ורעננו את כרטיסיות Fireberry.
