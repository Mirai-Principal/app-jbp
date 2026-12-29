import { Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatCard, MatCardContent } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { Header } from '../../../shared/header/header';
import { ListaApiKeys } from './components/lista-api-keys/lista-api-keys';

@Component({
  selector: 'app-gestion-api-keys',
  imports: [Header, MatCard, MatCardContent, ReactiveFormsModule, MatInputModule, ListaApiKeys],
  templateUrl: './gestion-api-keys.html',
  styleUrl: './gestion-api-keys.scss',
})
export class GestionApiKeys {}
