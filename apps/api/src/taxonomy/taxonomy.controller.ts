import { Controller, Get } from '@nestjs/common';
import { TaxonomyService } from './taxonomy.service';

@Controller({ version: '1', path: 'professions' })
export class ProfessionsController {
  constructor(private readonly taxonomy: TaxonomyService) {}

  @Get()
  list() {
    return this.taxonomy.professions();
  }
}

@Controller({ version: '1', path: 'industries' })
export class IndustriesController {
  constructor(private readonly taxonomy: TaxonomyService) {}

  @Get()
  list() {
    return this.taxonomy.industries();
  }
}
