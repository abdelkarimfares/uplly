import { registerRootComponent } from 'expo';
// La tâche GPS doit être définie avant tout le reste
import './src/services/tracker';
import App from './src/ui/App';

registerRootComponent(App);
