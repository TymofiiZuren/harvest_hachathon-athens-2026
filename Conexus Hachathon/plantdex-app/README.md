# PlantDex

PlantDex is a React Native app built with Expo. Take a photo of a plant or pick one from your gallery to identify it and add it to your collection. In classroom mode, teachers can set missions and students can earn points by finding the right plants.

## Setup

We use Node.js 22. You'll also need [Expo Go for SDK 54](https://expo.dev/go?sdkVersion=54) on your phone and a [Pl@ntNet API key](https://my.plantnet.org/settings/api-key).

Install the dependencies from the repository root.

```sh
cd "Conexus Hachathon/plantdex-app"
npm install
```

Create `.env.local` next to `package.json` and replace `your_key_here` with your key.

```dotenv
EXPO_PUBLIC_PLANTNET_API_KEY=your_key_here
```

Git ignores `.env.local`, but Expo includes the key in the app. For a public release, move the Pl@ntNet request to a server.

## Run on your phone

Connect your phone and computer to the same Wi-Fi network. Start Expo from `plantdex-app`.

```sh
npx expo start
```

Scan the QR code in the terminal with Expo Go on Android or the Camera app on iPhone.

If campus Wi-Fi blocks the connection, stop Expo with `Ctrl+C` and [use a tunnel](https://docs.expo.dev/more/expo-cli/#tunneling) instead. Install `@expo/ngrok` once.

```sh
npm install -g @expo/ngrok
npx expo start --tunnel
```

## Try a scan

Tap **Skip login — just scan plants** and take a clear photo of a leaf or flower. PlantDex sends the photo to Pl@ntNet for identification. When available, the result includes a short description from Wikipedia and a map of recorded sightings from GBIF.

Tap **Add to collection** to save the sighting. A new species earns 100 points and a repeat sighting earns 10. Your collection and progress stay on your phone.

If the connection drops, tap **Retry this photo** once you're back online. Failed scans don't cost you points or garden health.

## Code

- [App.js](App.js) handles navigation.
- [src/screens](src/screens) contains the scanner, collection and classroom screens.
- [src/services](src/services) handles requests to Pl@ntNet, Wikipedia and GBIF.
- [src/store](src/store) saves progress with Zustand and AsyncStorage.
