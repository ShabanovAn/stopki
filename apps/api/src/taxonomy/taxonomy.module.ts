import { Module } from '@nestjs/common';
import { IndustriesController, ProfessionsController } from './taxonomy.controller';
import { TaxonomyService } from './taxonomy.service';

@Module({
  controllers: [ProfessionsController, IndustriesController],
  providers: [TaxonomyService],
  exports: [TaxonomyService],
})
export class TaxonomyModule {}
