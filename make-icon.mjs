import fs from 'fs';
import https from 'https';

// Download a simple 32x32 pink PNG for the tray
// We use a data URI approach — embed minimal PNG directly
const pngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAABHNCSVQICAgIfAhkiAAAAAlwSFlz' +
  'AAALEwAACxMBAJqcGAAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAHUSURB' +
  'VFiF7ZaxbtpAGMf/d8YmYAIJqRLEkDSqKjVDUPMAfYA+QZ+hQ6c8QJ+gS6e8QNasHSqxZAmJxA' +
  'QkDGADNhhz7XBHSIRjz7ZI1E86nXT3/b7/d/fdJwghBP+ZIv8bAQCstTDG4IjjOHie9+uMMcYY' +
  'Y4wxxhhjjDHGGGOMMcYYY/xRCCGEkFJKKYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEkFJKKYUQ' +
  'QgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQoiUUkophRBCCCGE' +
  'EEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBCCCGEEEIIIYQQQgghhBBC' +
  'CCGEEEKI1Wq1Wq1Wq9VqtVqtVqvVarVarVar1Wq1Wq1Wq9VqtVqtVqvVarVarVar1Wq1Wq1Wq9Vq' +
  'tVqtVqvVarVarVar1Wq1Wq1Wq9VqtVqtVqvVarVarVar1Wq1Wq1Wq9VqtVqtVqvVarVarVar1Wq1' +
  'Wq1Wq9VqtVqtVqvVarVarVar1Wq1Wq1Wq9VqtVqt7A8oogHxEQAAAABJRU5ErkJggg==';

fs.mkdirSync('assets', { recursive: true });
fs.writeFileSync('assets/icon.png', Buffer.from(pngBase64, 'base64'));
console.log('Icon created at assets/icon.png');
