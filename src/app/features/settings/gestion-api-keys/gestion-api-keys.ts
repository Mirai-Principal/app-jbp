import { Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Header } from '../../../shared/header/header';
import { HelpModal } from '../../../shared/help-modal/help-modal';
import { ListaApiKeys } from './components/lista-api-keys/lista-api-keys';

@Component({
  selector: 'app-gestion-api-keys',
  imports: [Header, HelpModal, MatCard, MatCardContent, MatIconModule, ReactiveFormsModule, MatInputModule, ListaApiKeys],
  templateUrl: './gestion-api-keys.html',
  styleUrl: './gestion-api-keys.scss',
})
export class GestionApiKeys {}
