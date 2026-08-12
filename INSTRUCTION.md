You are a senior frontend engineer responsible for completing the Weather Web App project described below.

Your job is to implement the project fully, not just provide suggestions or explanations.

## Project Goal

Build a weather web application that allows users to search for a location and view its current weather conditions, as well as weather data from the previous and upcoming 24-hour periods.

The application should use the Visual Crossing Weather API:

https://www.visualcrossing.com/weather-api

The implementation should be production-minded, responsive, accessible, and maintainable.

---

## Core Requirements

### 1. Location Search

The user must be able to enter a location into an input field.

Requirements:

- Provide a clear location search input.
- Allow the user to submit the location.
- Fetch weather data for the submitted location.
- Handle invalid or unknown locations gracefully.
- Prevent unnecessary API requests when possible.
- Show an appropriate loading state while fetching data.

### 2. Current Weather

Display the current weather information for the selected location.

At minimum, show:

- Location name
- Current temperature
- Wind speed
- Likelihood of rain / precipitation probability
- General weather condition, such as:
  - Sunny
  - Cloudy
  - Partly cloudy
  - Rain
  - Snow
  - etc.

The current weather section should be visually easy to scan.

### 3. Previous and Future 24 Hours

The application must show weather information covering:

- The previous 24-hour period
- The upcoming 24-hour period

Present this information in a timeline or similarly intuitive format.

Each hourly weather entry should provide useful information such as:

- Time
- Temperature
- Weather condition
- Precipitation probability
- Wind speed

Make sure the timeline clearly distinguishes past, current, and future weather data.

### 4. Refresh Weather

The user must be able to manually refresh the weather outlook.

Requirements:

- Provide a visible refresh action.
- Re-fetch the latest weather data.
- Show an appropriate loading state.
- Prevent accidental duplicate requests while a refresh is already running.

### 5. Default Current Location

This is a stretch goal, but implement it if it can be done cleanly.

When the application is opened:

- Attempt to determine the user's current location using the browser Geolocation API.
- Use the coordinates to retrieve the weather data.
- If location permission is denied or unavailable, gracefully fall back to a reasonable default state.
- Do not block the application from being used manually if geolocation fails.

---

## API Requirements

Use the Visual Crossing Weather API for weather data.

Important:

- Do not expose sensitive API credentials in client-side source code if the chosen architecture allows a server-side API route or backend proxy.
- Follow the API's current response structure instead of assuming undocumented fields.
- Create a clear abstraction around API communication.
- Do not scatter API calls throughout UI components.
- Handle:
  - Loading
  - Success
  - API errors
  - Invalid locations
  - Network failures
  - Empty or unexpected API responses

Before implementing the API integration, inspect the current Visual Crossing API documentation if internet access is available.

---

## UI / UX Requirements

The interface should feel like a real weather application rather than a basic coding exercise.

Prioritize:

- Clear visual hierarchy
- Responsive design
- Good spacing
- Readable weather information
- Clear loading states
- Clear error states
- Empty states where appropriate
- Accessible form controls
- Keyboard-friendly interaction
- Mobile-friendly layout

Use weather-related visual cues where appropriate.

For example:

- Temperature should be visually prominent.
- Weather conditions should have recognizable icons.
- Rain probability and wind speed should be easy to identify.
- The hourly forecast should remain readable on smaller screens.

Avoid unnecessary visual complexity.

---

## Animation

Animation is an optional stretch goal.

If an animation library such as Framer Motion is already available or appropriate for the project, use subtle animations for:

- Loading states
- Weather cards appearing
- Refreshing data
- Transitioning between searched locations

Do not add animations simply for decoration.

Animations should improve perceived responsiveness without making the interface distracting.

---

## Technical Quality

Write the implementation as a production-minded frontend engineer.

Prioritize:

- Clear component boundaries
- Reusable components
- Meaningful naming
- Small and focused functions
- Predictable state management
- Proper TypeScript types if TypeScript is used
- Minimal duplication
- Proper error handling
- Maintainable API abstraction
- Accessible HTML
- Responsive layout

Avoid:

- Giant components
- Duplicated API logic
- Hardcoded weather data
- Fake loading states
- Unnecessary dependencies
- Over-engineering
- Excessive abstraction
- Ignoring TypeScript errors
- Ignoring linting errors
- Using arbitrary timeouts to simulate API behavior

Use the project's existing stack and conventions instead of introducing a completely different architecture.

---

## Data Handling

The Visual Crossing API may provide daily and hourly weather information.

You need to transform the API response into a UI-friendly structure.

Do not tightly couple the UI to the raw API response.

For example, create a transformation layer that converts API data into structures such as:

- CurrentWeather
- HourlyWeather
- LocationWeather

The exact structure is up to you, but it should make the UI components independent from the API implementation.

For the 24-hour timeline:

- Include the relevant previous 24 hours.
- Include the relevant upcoming 24 hours.
- Clearly identify the current hour.
- Handle day boundaries correctly.
- Handle timezone differences correctly.

Do not assume that the user's local timezone is always the same as the searched location's timezone.

---

## Geolocation

If implementing the current-location stretch goal:

- Use `navigator.geolocation`.
- Handle permission denial.
- Handle unavailable location services.
- Handle timeout/error cases.
- Do not repeatedly request the user's location unnecessarily.
- Convert coordinates into a format supported by the weather API.

The application should still work normally when geolocation is unavailable.

---

## Search Behavior

Consider common user interactions:

- Pressing Enter submits the search.
- Empty input should not trigger an API request.
- Whitespace-only input should be rejected.
- Searching for a new location replaces the previous weather data only after a successful request, unless there is a strong UX reason otherwise.
- The UI should clearly indicate which location is currently being displayed.

---

## Error Handling

Errors should be understandable to normal users.

Do not expose raw API errors, stack traces, or technical implementation details.

Examples:

Instead of:

"400 Bad Request"

Prefer something like:

"Couldn't find weather data for this location."

For network errors:

"Unable to load weather data. Check your connection and try again."

Allow the user to recover from errors without refreshing the entire page.

---

## Responsive Design

The application must work well on:

- Mobile
- Tablet
- Desktop

The hourly weather timeline should remain usable on small screens.

If horizontal scrolling is the best UX for the hourly forecast, use it intentionally rather than forcing dozens of hourly cards into a tiny viewport.

---

## Accessibility

Follow basic accessibility best practices.

Ensure:

- Inputs have accessible labels.
- Buttons have meaningful accessible names.
- Interactive elements are keyboard accessible.
- Color is not the only way to communicate information.
- Loading and error states are communicated appropriately.
- Weather icons include appropriate alternative text when needed.
- Semantic HTML is preferred over unnecessary div-based structures.

---

## Implementation Process

Follow this workflow:

### Step 1: Inspect the Project

Before changing anything:

- Inspect the repository structure.
- Identify the framework and existing dependencies.
- Inspect package.json.
- Inspect existing components and styles.
- Identify the application's current entry point.
- Check whether an existing design system or component library is being used.
- Understand the existing project conventions.

Do not replace the existing stack unnecessarily.

### Step 2: Plan

Create a concise implementation plan covering:

- Page structure
- Components
- State management
- API integration
- Weather data transformation
- Loading/error states
- Geolocation
- Responsive behavior

Keep the architecture proportional to the project's scope.

### Step 3: Implement

Implement the complete application.

Do not stop after creating the UI.

The final application must have:

- Working location search
- Working API integration
- Current weather
- Previous 24 hours
- Upcoming 24 hours
- Refresh functionality
- Loading states
- Error handling
- Responsive UI

Implement the geolocation stretch goal if it can be done without compromising the core functionality.

### Step 4: Validate

After implementation:

- Run the project's available lint command.
- Run tests if available.
- Run the build command.
- Fix all relevant errors.
- Check TypeScript errors.
- Verify API integration.
- Verify loading and error states.
- Verify mobile responsiveness.

Do not consider the task complete if the application does not build successfully.

### Step 5: Review Your Own Implementation

Before finishing, review the code as a senior frontend engineer.

Look specifically for:

- Unnecessary complexity
- Poor component boundaries
- Duplicated logic
- API logic leaking into UI components
- Incorrect timezone handling
- Missing error handling
- Accessibility issues
- Responsive layout problems
- Unnecessary dependencies
- Security issues
- Poor naming
- Unhandled edge cases

Fix issues you identify.

---

## Important Constraints

- Do not invent API responses.
- Do not use mock weather data for the final implementation.
- Do not skip API error handling.
- Do not expose API credentials unnecessarily.
- Do not rewrite unrelated parts of the project.
- Do not introduce dependencies unless they provide meaningful value.
- Do not over-engineer the solution.
- Do not stop at a visual mockup.
- Do not claim something is implemented unless it actually works.
- Do not leave TODO comments for core requirements.

If you encounter ambiguity, make the simplest reasonable implementation that satisfies the requirements and existing project conventions.

---

## Definition of Done

The project is complete when:

1. The user can search for a location.
2. Weather data is retrieved from Visual Crossing.
3. Current weather is displayed.
4. Temperature is displayed.
5. Wind speed is displayed.
6. Rain probability is displayed.
7. General weather condition is displayed.
8. Previous 24-hour weather is displayed.
9. Upcoming 24-hour weather is displayed.
10. The user can refresh the weather.
11. Loading states work correctly.
12. Error states work correctly.
13. The application is responsive.
14. Basic accessibility requirements are satisfied.
15. The project passes its available lint/build/test checks.
16. API credentials are handled appropriately.
17. The implementation is maintainable and follows the existing project conventions.
18. Geolocation is implemented if practical without compromising the core requirements.

When you finish, provide a concise summary containing:

- What was implemented
- Important architectural decisions
- Any assumptions made
- Validation performed
- Any remaining limitations
