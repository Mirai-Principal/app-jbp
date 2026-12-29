import { Component, inject, signal } from '@angular/core';
import { DirectorioTelefonicoService } from './services/directorio-telefonico.service';
import { Contacto } from './directorio-telefonico.model';
import { Contacto as ContactoComponent } from './components/contacto/contacto';
import { Observable } from 'rxjs';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { map, startWith } from 'rxjs/operators';
import { ArrayUtils } from '../../shared/arrayUtils';
import { MatCardContent, MatCard } from "@angular/material/card";
import { MatFormField, MatInputModule } from "@angular/material/input";
import { MatTableModule } from '@angular/material/table';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { CommonModule } from '@angular/common';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Header } from '../../shared/header/header';
import { HelpModal } from '../../shared/help-modal/help-modal';
import { LoaderPage } from '../../shared/loader-page/loader-page';
import { MatDialog } from '@angular/material/dialog';
import { Alert } from '../../shared/alert/alert';
import { SweetAlertService } from '../../shared/alert/services/sweet-alert.service';

@Component({
  selector: 'app-directorio-telefonico',
  imports: [
    CommonModule,
    Header,
    HelpModal,
    MatCardContent,
    MatFormField,
    MatInputModule,
    MatCard,
    MatTableModule,
    MatIconModule,
    ReactiveFormsModule,
    LoaderPage,
    MatButtonModule,
  ],
  templateUrl: './directorio-telefonico.html',
  styleUrl: './directorio-telefonico.scss',
})
export class DirectorioTelefonico {

  // DI
  private sweetAlert = inject(SweetAlertService);

  // controles de ingreso en la UI para búsqueda
  txtSearch = new FormControl();
  displayedColumns: string[] = ['CONTACTO', 'Ext', 'DEPARTAMENTO', 'PLANTA'];
  hasTicsAccess = false;
  contactos: Contacto[] = [];
  contactosFiltered!: Observable<Contacto[]>;

  // Sorting properties
  private readonly collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  activeSortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';
  sortStatusMessage: string = '';
  // Estado de carga
  isLoading = signal(false);


  constructor(private directorioService: DirectorioTelefonicoService, private dialog: MatDialog) {
    this.hasTicsAccess = this.directorioService.ModulosAcceso?.tics === true;
    if (this.hasTicsAccess) {
      this.displayedColumns.push('ACCIONES');
    }
    this.cargarContactos();
  }

  cargarContactos() {
    this.isLoading.set(true);

    this.directorioService.getDirectorio().subscribe({
      next: (contactos) => {
        //console.log(contactos);
        this.contactos = Array.from(contactos);
        this.mostrarResultadoBusqueda();
      },
      error: (error) => {
        this.isLoading.set(false);
        this.sweetAlert.error('Error', "Error al cargar el directorio")
        console.error('Error al obtener los datos: ', error);
      },
      complete: () => {
        this.isLoading.set(false);
      }
    })
  }
  mostrarResultadoBusqueda() {
    this.contactosFiltered = this.txtSearch.valueChanges.pipe(
      startWith(''),
      map(value => this.filtrarContacto(value))
    );
  }
  filtrarContacto(me: string): Contacto[] {
    let ms: Contacto[];
    ms = new Array();
    if (me) {
      me = me.toLocaleLowerCase();
    }
    const matrixToken = me.split(' ');
    for (const item of this.contactos) {
      if (ArrayUtils.contieneTokens(item.CONTACTO + ' ' + item.DEPARTAMENTO + ' ' + item.PLANTA + ' ' + item.Ext, matrixToken)) {
        ms.push(item);
      }
    }
    return ms;
  }

  openContactoDialog(contacto?: Contacto): void {
    const dialogRef = this.dialog.open(ContactoComponent, {
      width: '500px',
      data: contacto || null
    });

    dialogRef.afterClosed().subscribe((result: Contacto) => {
      if (result) {
        this.isLoading.set(true);
        if (result.ID) {
          this.directorioService.updateContacto(result.ID, result).subscribe({
            next: () => {
              this.sweetAlert.success('Éxito', 'Contacto actualizado correctamente');
              this.cargarContactos();
              this.txtSearch.setValue('');
            },
            error: (err) => {
              this.isLoading.set(false);
              this.sweetAlert.error('Error', 'No se pudo actualizar el contacto');
              console.error(err);
            }
          });
        } else {
          this.directorioService.addContacto(result).subscribe({
            next: () => {
              this.sweetAlert.success('Éxito', 'Contacto creado correctamente');
              this.cargarContactos();
            },
            error: (err) => {
              this.isLoading.set(false);
              this.sweetAlert.error('Error', 'No se pudo crear el contacto');
              console.error(err);
            }
          });
        }
      }
    });
  }

  deleteContacto(contacto: Contacto): void {
    if (!contacto.ID) return;
    
    this.sweetAlert.confirm({
      title: '¿Estás seguro?',
      message: `¿Deseas eliminar el contacto ${contacto.CONTACTO}?`,
      type: 'warning'
    }).subscribe(confirmed => {
      if (confirmed) {
        this.isLoading.set(true);
        this.directorioService.deleteContacto(contacto.ID!).subscribe({
          next: () => {
            this.sweetAlert.success('Éxito', 'Contacto eliminado correctamente');
            this.cargarContactos();
          },
          error: (err) => {
            this.isLoading.set(false);
            this.sweetAlert.error('Error', 'No se pudo eliminar el contacto');
            console.error(err);
          }
        });
      }
    });
  }

  clearSearch(): void {
    this.txtSearch.setValue('');
  }

  exportToExcel(): void {
    if (!this.contactos || this.contactos.length === 0) {
      this.sweetAlert.warning('Atención', 'No hay datos para exportar');
      return;
    }

    const dataToExport = this.contactos.map(item => ({
      'Contacto': item.CONTACTO,
      'Extensión': item.Ext,
      'Departamento': item.DEPARTAMENTO,
      'Planta': item.PLANTA
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(dataToExport);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Directorio');

    XLSX.writeFile(wb, 'Directorio_Telefonico.xlsx');
  }

  exportToPDF(): void {
    if (!this.contactos || this.contactos.length === 0) {
      this.sweetAlert.warning('Atención', 'No hay datos para exportar');
      return;
    }

    const doc = new jsPDF();

    const dataToExport = this.contactos.map(item => [
      item.CONTACTO || '',
      item.Ext?.toString() || '',
      item.DEPARTAMENTO || '',
      item.PLANTA || ''
    ]);

    autoTable(doc, {
      head: [['Contacto', 'Extensión', 'Departamento', 'Planta']],
      body: dataToExport,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      margin: { top: 20 },
      didDrawPage: (data) => {
        // Título del documento
        doc.setFontSize(16);
        doc.text('Directorio Telefónico', data.settings.margin.left, 15);
      }
    });

    doc.save('Directorio_Telefonico.pdf');
  }

  getAriaSort(column: string): 'ascending' | 'descending' | null {
    if (this.activeSortColumn !== column) {
      return null;
    }
    return this.sortDirection === 'asc' ? 'ascending' : 'descending';
  }

  sortByColumn(column: string): void {
    // If clicking the same column, toggle direction
    if (this.activeSortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      // If clicking different column, set to ascending
      this.activeSortColumn = column;
      this.sortDirection = 'asc';
    }

    const labels: Record<string, string> = {
      CONTACTO: 'Contacto',
      Ext: 'Extensión',
      DEPARTAMENTO: 'Departamento',
      PLANTA: 'Planta',
    };
    this.sortStatusMessage = `Ordenado por ${labels[column] ?? column}, ${this.sortDirection === 'asc' ? 'ascendente' : 'descendente'}`;

    // Apply sorting
    this.applySorting();
  }

  private applySorting(): void {
    const factor = this.sortDirection === 'asc' ? 1 : -1;
    const sortedData = [...this.contactos].sort((a, b) => {
      let aValue = '';
      let bValue = '';

      // Get values based on column
      switch (this.activeSortColumn) {
        case 'CONTACTO':
          aValue = a.CONTACTO || '';
          bValue = b.CONTACTO || '';
          break;
        case 'Ext':
          aValue = a.Ext?.toString() || '';
          bValue = b.Ext?.toString() || '';
          break;
        case 'DEPARTAMENTO':
          aValue = a.DEPARTAMENTO || '';
          bValue = b.DEPARTAMENTO || '';
          break;
        case 'PLANTA':
          aValue = a.PLANTA || '';
          bValue = b.PLANTA || '';
          break;
        default:
          return 0;
      }

      return this.collator.compare(aValue, bValue) * factor;
    });

    // Update the filtered data
    this.contactosFiltered = new Observable<Contacto[]>(observer => {
      observer.next(sortedData);
    });
  }

}
