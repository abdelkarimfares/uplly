import { registerRootComponent } from 'expo';
// La tâche GPS doit être définie avant tout le reste
import './src/tracker';
import App from './App';

registerRootComponent(App);
