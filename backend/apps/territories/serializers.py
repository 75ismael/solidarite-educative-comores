from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import City, Island, Office, OfficeUser, TerritorialReport

User = get_user_model()


class IslandSerializer(serializers.ModelSerializer):
    cities_count = serializers.IntegerField(source='cities.count', read_only=True)

    class Meta:
        model = Island
        fields = ['id', 'code', 'name', 'is_active', 'cities_count', 'created_at']
        read_only_fields = ['id', 'created_at']


class CitySerializer(serializers.ModelSerializer):
    island_code = serializers.CharField(source='island.code', read_only=True)
    island_name = serializers.CharField(source='island.name', read_only=True)
    has_municipal_office = serializers.SerializerMethodField()

    class Meta:
        model = City
        fields = [
            'id',
            'island',
            'island_code',
            'island_name',
            'name',
            'normalized_name',
            'is_active',
            'has_municipal_office',
            'created_at',
        ]
        read_only_fields = ['id', 'normalized_name', 'created_at']

    def get_has_municipal_office(self, obj):
        return hasattr(obj, 'municipal_office') and obj.municipal_office is not None


class OfficeSerializer(serializers.ModelSerializer):
    office_type_display = serializers.CharField(source='get_office_type_display', read_only=True)
    effective_island_id = serializers.SerializerMethodField()
    effective_island_code = serializers.SerializerMethodField()
    effective_island_name = serializers.SerializerMethodField()
    city_name = serializers.CharField(source='city.name', read_only=True, default='')
    managers_count = serializers.SerializerMethodField()
    students_count = serializers.SerializerMethodField()
    mentors_count = serializers.SerializerMethodField()
    active_pairings_count = serializers.SerializerMethodField()

    class Meta:
        model = Office
        fields = [
            'id',
            'code',
            'name',
            'office_type',
            'office_type_display',
            'island',
            'city',
            'city_name',
            'effective_island_id',
            'effective_island_code',
            'effective_island_name',
            'is_active',
            'email',
            'phone',
            'address',
            'description',
            'managers_count',
            'students_count',
            'mentors_count',
            'active_pairings_count',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
        extra_kwargs = {
            'code': {'required': False, 'allow_blank': True},
        }

    def get_effective_island_id(self, obj):
        isl = obj.effective_island
        return isl.id if isl else None

    def get_effective_island_code(self, obj):
        isl = obj.effective_island
        return isl.code if isl else ''

    def get_effective_island_name(self, obj):
        isl = obj.effective_island
        return isl.name if isl else ''

    def get_managers_count(self, obj):
        annotated = getattr(obj, 'active_managers_count', None)
        if annotated is not None:
            return annotated
        return obj.office_users.filter(is_active=True).count()

    def get_students_count(self, obj):
        return getattr(obj, 'scoped_students_count', 0)

    def get_mentors_count(self, obj):
        return getattr(obj, 'scoped_mentors_count', 0)

    def get_active_pairings_count(self, obj):
        return getattr(obj, 'scoped_active_pairings_count', 0)

    def validate(self, attrs):
        office_type = attrs.get('office_type', getattr(self.instance, 'office_type', None))
        island = attrs.get('island', getattr(self.instance, 'island', None))
        city = attrs.get('city', getattr(self.instance, 'city', None))

        if office_type == Office.OfficeType.ISLAND:
            if not island:
                raise serializers.ValidationError({'island': 'Un bureau insulaire doit être rattaché à une île.'})
            if city is not None:
                raise serializers.ValidationError({'city': 'Un bureau insulaire ne doit pas être rattaché à une ville.'})
            qs = Office.objects.filter(office_type=Office.OfficeType.ISLAND, island=island)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({'island': 'Un bureau insulaire existe déjà pour cette île.'})

        elif office_type == Office.OfficeType.MUNICIPAL:
            if not city:
                raise serializers.ValidationError({'city': 'Un bureau municipal doit être rattaché à une ville.'})
            attrs['island'] = None
            qs = Office.objects.filter(office_type=Office.OfficeType.MUNICIPAL, city=city)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError({'city': 'Un bureau municipal existe déjà pour cette ville.'})
        else:
            raise serializers.ValidationError({'office_type': 'Type de bureau invalide.'})

        return attrs


class OfficeUserSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    user_role = serializers.CharField(source='user.role', read_only=True)
    user_role_display = serializers.CharField(source='user.get_role_display', read_only=True)
    user_is_active = serializers.BooleanField(source='user.is_active', read_only=True)
    office_name = serializers.CharField(source='office.name', read_only=True)
    office_code = serializers.CharField(source='office.code', read_only=True)
    office_type = serializers.CharField(source='office.office_type', read_only=True)
    island_name = serializers.SerializerMethodField()
    city_name = serializers.CharField(source='office.city.name', read_only=True, default='')

    class Meta:
        model = OfficeUser
        fields = [
            'id',
            'user',
            'user_email',
            'user_name',
            'user_role',
            'user_role_display',
            'user_is_active',
            'office',
            'office_name',
            'office_code',
            'office_type',
            'island_name',
            'city_name',
            'title',
            'can_validate_registrations',
            'can_manage_municipal_offices',
            'can_assign_mentors',
            'can_authorize_cross_territory',
            'can_view_reports',
            'can_submit_reports',
            'can_manage_staff',
            'is_active',
            'assigned_by',
            'assigned_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'assigned_by', 'assigned_at', 'updated_at']

    def get_user_name(self, obj):
        return obj.user.get_full_name() or obj.user.email

    def get_island_name(self, obj):
        isl = obj.office.effective_island
        return isl.name if isl else ''


class TerritorialReportSerializer(serializers.ModelSerializer):
    office_name = serializers.CharField(source='office.name', read_only=True)
    office_type = serializers.CharField(source='office.office_type', read_only=True)
    city_name = serializers.CharField(source='office.city.name', read_only=True, default='')
    island_name = serializers.SerializerMethodField()
    recipient_office_name = serializers.CharField(source='recipient_office.name', read_only=True, default='')
    submitted_by_name = serializers.SerializerMethodField()
    reviewed_by_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = TerritorialReport
        fields = [
            'id',
            'office',
            'office_name',
            'office_type',
            'city_name',
            'island_name',
            'recipient_office',
            'recipient_office_name',
            'submitted_by',
            'submitted_by_name',
            'period_label',
            'title',
            'summary',
            'challenges',
            'recommendations',
            'metrics_snapshot',
            'status',
            'status_display',
            'reviewed_by',
            'reviewed_by_name',
            'review_notes',
            'submitted_at',
            'reviewed_at',
        ]
        read_only_fields = [
            'id',
            'submitted_by',
            'metrics_snapshot',
            'reviewed_by',
            'submitted_at',
            'reviewed_at',
        ]

    def get_island_name(self, obj):
        isl = obj.office.effective_island
        return isl.name if isl else ''

    def get_submitted_by_name(self, obj):
        if not obj.submitted_by_id:
            return ''
        return obj.submitted_by.get_full_name() or obj.submitted_by.email

    def get_reviewed_by_name(self, obj):
        if not obj.reviewed_by_id:
            return ''
        return obj.reviewed_by.get_full_name() or obj.reviewed_by.email
