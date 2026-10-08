import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type ThemeMode = 'light' | 'dark';
export const THEME_STORAGE_KEY = 'appTheme';

interface ThemeState {
  mode: ThemeMode;
}

const initialState: ThemeState = {
  mode: 'light',
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setTheme(state, action: PayloadAction<ThemeMode>) {
      state.mode = action.payload;
      AsyncStorage.setItem(THEME_STORAGE_KEY, action.payload).catch(err => {
        console.error('Error saving theme to AsyncStorage:', err);
      });
    },
    toggleTheme(state) {
      const nextMode: ThemeMode = state.mode === 'light' ? 'dark' : 'light';
      state.mode = nextMode;
      AsyncStorage.setItem(THEME_STORAGE_KEY, nextMode).catch(err => {
        console.error('Error saving theme to AsyncStorage:', err);
      });
    },
  },
});

export const { setTheme, toggleTheme } = themeSlice.actions;
export default themeSlice.reducer;
