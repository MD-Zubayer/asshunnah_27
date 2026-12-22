# Visual design switch

The app keeps two visual palettes behind one build-time flag. The existing
palette is `classic`; the green As-Sunnah palette is `refresh`.

## Select a design

Set `EXPO_PUBLIC_VISUAL_THEME` in the environment used for the Android/iOS
build:

```env
EXPO_PUBLIC_VISUAL_THEME=refresh
```

To restore the previous palette, change it to:

```env
EXPO_PUBLIC_VISUAL_THEME=classic
```

The variable is read in `src/constants/theme.ts`. If it is unset or has an
unknown value, the app uses `refresh`. Expo embeds public environment values in
the JavaScript bundle at build time, so create and distribute a new build after
changing the value. No user data or app settings are changed by switching.

Keep both palette definitions in `src/constants/theme.ts` when updating the
design so the rollback remains available.
