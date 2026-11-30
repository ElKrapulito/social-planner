import { ChangeDetectionStrategy, Component } from '@angular/core';
import { StyleGuide } from './style-guide/style-guide';

@Component({
  selector: 'app-root',
  imports: [StyleGuide],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
